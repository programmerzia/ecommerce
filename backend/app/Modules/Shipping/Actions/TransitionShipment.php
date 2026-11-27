<?php

namespace App\Modules\Shipping\Actions;

use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\FulfilmentOrder;
use App\Modules\Orders\Contracts\OrderFulfilment;
use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Modules\Shipping\Events\ShipmentDelivered;
use App\Modules\Shipping\Events\ShipmentDispatched;
use App\Modules\Shipping\Events\ShipmentOutForDelivery;
use App\Modules\Shipping\Events\ShipmentReturned;
use App\Modules\Shipping\Events\ShipmentStatusChanged;
use App\Modules\Shipping\Models\Courier;
use App\Modules\Shipping\Models\Shipment;
use App\Modules\Shipping\Models\ShipmentItem;
use App\Modules\Shipping\Models\ShipmentTrackingEvent;
use App\Modules\Shipping\Support\CourierRegistry;
use App\Modules\Shipping\Support\ShipmentTransitions;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;
use LogicException;

/**
 * The shipment state machine (SHP-01). One transaction:
 *
 *   lock the order row, then the shipment row
 *   same status as asked          -> nothing changes, returns false (a repeated request is harmless)
 *   map check                     -> INVALID_STATUS_TRANSITION
 *   UPDATE ... WHERE status = :from (compare-and-set), the timestamp of the new state
 *   tracking event + `shipment` history row on the order + `shipment.status_changed` audit
 *   -> picked_up                  StockLedger::commit (the order's reservation becomes a sale, ADR-013)
 *   -> returned_to_merchant       StockLedger::restock of every shipment item (`return` movements)
 *   -> cancelled                  the courier booking is cancelled after commit
 *   events after commit
 *
 * The status guard makes the stock effects happen exactly once: only the request that wins the
 * compare-and-set gets to them, and both are inside its transaction.
 */
class TransitionShipment
{
    private const ATTEMPTS = 3;

    public function __construct(
        private OrderHistory $history,
        private OrderFulfilment $orders,
        private StockLedger $stock,
        private CourierRegistry $couriers,
    ) {}

    /**
     * @return bool true when this call changed the status
     *
     * @throws ApiException NOT_FOUND (404); INVALID_STATUS_TRANSITION (409)
     */
    public function handle(string $shipmentPublicId, ShipmentStatus $to, Actor $actor, ?string $note = null): bool
    {
        return DB::transaction(function () use ($shipmentPublicId, $to, $actor, $note) {
            // Lock order: the order row, then the shipment row (the same order as cancellation and booking take them).
            $orderId = Shipment::query()->where('public_id', $shipmentPublicId)->value('order_id');
            $order = $orderId === null ? null : $this->orders->findById($orderId, lock: true);
            $shipment = $order === null ? null : Shipment::query()->where('public_id', $shipmentPublicId)->lockForUpdate()
                ->first(['id', 'public_id', 'order_id', 'courier_id', 'courier_name', 'consignment_id', 'tracking_url', 'status', 'cod_amount']);
            if ($shipment === null) {
                throw new ApiException('NOT_FOUND', __('Shipment not found.'), 404);
            }

            $from = $shipment->status;
            if ($from === $to) {
                return false;
            }
            if (! ShipmentTransitions::allows($from, $to)) {
                throw $this->illegal($from, $to);
            }

            $now = now();
            $changes = ['status' => $to->value, 'updated_at' => $now];
            $stamp = match ($to) {
                ShipmentStatus::PickedUp => 'picked_up_at',
                ShipmentStatus::Delivered => 'delivered_at',
                ShipmentStatus::ReturnedToMerchant => 'returned_at',
                ShipmentStatus::Cancelled => 'cancelled_at',
                default => null,
            };
            if ($stamp !== null) {
                $changes[$stamp] = $now;
            }

            $affected = DB::table('shipments')->where('id', $shipment->id)->where('status', $from->value)->update($changes);
            if ($affected !== 1) {
                throw $this->illegal(Shipment::query()->whereKey($shipment->id)->value('status'), $to);   // cast to ShipmentStatus
            }

            ShipmentTrackingEvent::query()->create([
                'shipment_id' => $shipment->id, 'status' => $to, 'message' => $note === null ? null : mb_substr($note, 0, 500), 'occurred_at' => $now,
            ]);
            // The history row feeds the customer's timeline, so it carries no staff text; the note stays on the tracking event.
            $this->history->record($order->id, OrderHistory::MACHINE_SHIPMENT, $from->value, $to->value, $actor);
            Audit::record('shipment.status_changed', $shipment, ['status' => $from->value], ['status' => $to->value, 'note' => $note]);

            match ($to) {
                ShipmentStatus::PickedUp => $this->commitStock($shipment, $order),
                ShipmentStatus::ReturnedToMerchant => $this->restock($shipment, $actor, $note),
                ShipmentStatus::Cancelled => $this->cancelBooking($shipment),
                default => null,
            };

            $this->dispatchEvents($shipment, $order, $from, $to, $actor);

            return true;
        }, self::ATTEMPTS);
    }

    /** The parcel left with the courier: the order's reservation becomes a sale (on_hand and reserved both drop). */
    private function commitStock(Shipment $shipment, FulfilmentOrder $order): void
    {
        $committed = $this->stock->commit('order', $order->publicId);

        // Zero is fine only when another parcel of the same order already took the reservation with it.
        if ($committed === 0) {
            $otherDispatched = Shipment::query()->where('order_id', $order->id)->whereKeyNot($shipment->id)
                ->whereNotIn('status', [ShipmentStatus::Pending->value, ShipmentStatus::PickupRequested->value, ShipmentStatus::Cancelled->value])
                ->exists();
            if (! $otherDispatched) {
                throw new LogicException("Order {$order->publicId} has no active stock reservation to commit at pickup.");
            }
        }
    }

    /** The parcel came back unopened: every item goes back on hand, once (guarded by the status change above). */
    private function restock(Shipment $shipment, Actor $actor, ?string $note): void
    {
        $staffId = $actor->type === Actor::STAFF ? $actor->id : null;
        $items = ShipmentItem::query()->where('shipment_id', $shipment->id)->orderBy('variant_id')->get(['variant_id', 'quantity']);

        foreach ($items as $item) {
            $this->stock->restock($item->variant_id, $item->quantity, RestockReason::Return, 'shipment', $shipment->public_id, $staffId,
                $note ?? __('Parcel returned to merchant'));
        }
    }

    /** Courier APIs are never called inside a transaction (the manual driver calls nothing). */
    private function cancelBooking(Shipment $shipment): void
    {
        $code = Courier::query()->whereKey($shipment->courier_id)->value('code');
        $consignment = $shipment->consignment_id;

        DB::afterCommit(function () use ($code, $consignment) {
            $this->couriers->driver($code)?->cancelParcel($consignment);
        });
    }

    private function dispatchEvents(Shipment $shipment, FulfilmentOrder $order, ?ShipmentStatus $from, ShipmentStatus $to, Actor $actor): void
    {
        $args = self::eventArgs($shipment, $order, $from, $to, $actor, Courier::query()->whereKey($shipment->courier_id)->value('code'));

        ShipmentStatusChanged::dispatch(...$args);
        match ($to) {
            ShipmentStatus::PickedUp => ShipmentDispatched::dispatch(...$args),
            ShipmentStatus::OutForDelivery => ShipmentOutForDelivery::dispatch(...$args),
            ShipmentStatus::Delivered => ShipmentDelivered::dispatch(...$args),
            ShipmentStatus::ReturnedToMerchant => ShipmentReturned::dispatch(...$args),
            default => null,
        };
    }

    /** @return array<string, mixed> the named arguments of a ShipmentEvent */
    public static function eventArgs(Shipment $shipment, FulfilmentOrder $order, ?ShipmentStatus $from, ShipmentStatus $to, Actor $actor, string $courierCode): array
    {
        return [
            'orderId' => $order->id,
            'orderPublicId' => $order->publicId,
            'orderNumber' => $order->orderNumber,
            'shipmentId' => $shipment->id,
            'shipmentPublicId' => $shipment->public_id,
            'courierCode' => $courierCode,
            'courier' => $shipment->courier_name,
            'trackingNumber' => $shipment->consignment_id,
            'trackingUrl' => $shipment->tracking_url,
            'fromStatus' => $from?->value,
            'status' => $to->value,
            'codAmount' => $shipment->cod_amount->poisha,
            'actorType' => $actor->type,
            'actorId' => $actor->id,
        ];
    }

    private function illegal(ShipmentStatus $from, ShipmentStatus $to): ApiException
    {
        return new ApiException('INVALID_STATUS_TRANSITION', __('A shipment cannot move from :from to :to.', ['from' => $from->value, 'to' => $to->value]), 409, [
            'from' => $from->value, 'to' => $to->value,
        ]);
    }
}
