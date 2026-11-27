<?php

namespace App\Modules\Shipping\Actions;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderFulfilment;
use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Orders\Contracts\OrderLifecycle;
use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Payments\Contracts\OrderPayments;
use App\Modules\Payments\Contracts\PaymentStatus;
use App\Modules\Shipping\Contracts\ParcelRequest;
use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Modules\Shipping\Events\ShipmentStatusChanged;
use App\Modules\Shipping\Models\Shipment;
use App\Modules\Shipping\Models\ShipmentItem;
use App\Modules\Shipping\Models\ShipmentTrackingEvent;
use App\Modules\Shipping\Support\CourierRegistry;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use App\Platform\Money\Money;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * SHP-11: records a parcel staff booked with a courier, for the whole order (one shipment per order at launch;
 * the schema allows more). One transaction:
 *
 *   lock the order row (OrderFulfilment)       a cancellation in flight waits, or has already won
 *   order confirmed or processing ?            -> ORDER_NOT_SHIPPABLE
 *   no live (not cancelled) shipment yet ?     -> SHIPMENT_ALREADY_EXISTS
 *   COD amount <= what is still due            -> VALIDATION_FAILED errors.cod_amount
 *   confirmed -> processing (OrderLifecycle)   a booked parcel means picking and packing are done
 *   driver createParcel (manual: what staff typed; an API driver books from a queued job, SHP-05)
 *   shipment `pending`, its items, a tracking event, a `shipment` history row, `shipment.created` audit
 *   ShipmentStatusChanged after commit
 *
 * Stock is not touched here: the order's reservation stays until pickup commits it.
 */
class CreateShipment
{
    private const ATTEMPTS = 3;

    public function __construct(
        private OrderFulfilment $orders,
        private OrderLifecycle $lifecycle,
        private OrderHistory $history,
        private OrderPayments $payments,
        private CourierRegistry $couriers,
    ) {}

    /**
     * @param  array{courier: string, courier_name: string, consignment_id: string, tracking_url?: ?string, cod_amount?: ?int, weight_grams?: ?int, note?: ?string}  $data
     *
     * @throws ApiException NOT_FOUND, ORDER_NOT_SHIPPABLE, SHIPMENT_ALREADY_EXISTS
     */
    public function handle(string $orderPublicId, array $data, Actor $actor): Shipment
    {
        return DB::transaction(function () use ($orderPublicId, $data, $actor) {
            $order = $this->orders->find($orderPublicId, lock: true);
            if ($order === null) {
                throw new ApiException('NOT_FOUND', __('Order not found.'), 404);
            }
            if (! in_array($order->status, [OrderStatus::Confirmed, OrderStatus::Processing], true)) {
                throw new ApiException('ORDER_NOT_SHIPPABLE', __('Only a confirmed or processing order can be shipped.'), 409, ['status' => $order->status->value]);
            }

            $live = Shipment::query()->where('order_id', $order->id)->where('status', '!=', ShipmentStatus::Cancelled->value)->value('public_id');
            if ($live !== null) {
                throw new ApiException('SHIPMENT_ALREADY_EXISTS', __('This order already has a shipment. Cancel it before booking another.'), 409, ['shipment_id' => $live]);
            }

            $courier = $this->couriers->courier($data['courier']);
            $driver = $this->couriers->driver($data['courier']);
            if ($courier === null || $driver === null) {
                throw ValidationException::withMessages(['courier' => __('This courier is not available.')]);
            }

            $due = $this->dueOnDelivery($order->id, $order->grandTotal);
            $cod = isset($data['cod_amount']) ? Money::fromPoisha((int) $data['cod_amount']) : $due;
            if ($cod->greaterThan($due)) {
                throw ValidationException::withMessages(['cod_amount' => __('The COD amount cannot be more than what is due on the order (:due poisha).', ['due' => $due->poisha])]);
            }

            if ($order->status === OrderStatus::Confirmed) {
                $this->lifecycle->transition($order->publicId, OrderStatus::Processing, $actor, __('Shipment booked'), OrderStatus::Confirmed);
            }

            $publicId = (string) Str::ulid();
            $parcel = $driver->createParcel(new ParcelRequest(
                shipmentPublicId: $publicId,
                orderNumber: $order->orderNumber,
                codAmount: $cod,
                weightGrams: $data['weight_grams'] ?? null,
                manualCourierName: trim($data['courier_name']),
                manualConsignmentId: trim($data['consignment_id']),
                manualTrackingUrl: $data['tracking_url'] ?? null,
            ));

            $now = now();
            try {
                $shipment = DB::transaction(fn () => Shipment::query()->create([
                    'public_id' => $publicId,
                    'order_id' => $order->id,
                    'vendor_order_id' => $order->vendorOrderIds()[0],   // one vendor order per order until the marketplace (ADR-016)
                    'courier_id' => $courier->id,
                    'courier_name' => $parcel->courierName,
                    'consignment_id' => $parcel->consignmentId,
                    'tracking_url' => $parcel->trackingUrl,
                    'status' => $parcel->status,
                    'cod_amount' => $cod,
                    'weight_grams' => $data['weight_grams'] ?? null,
                    'note' => $data['note'] ?? null,
                    'booked_at' => $now,
                ]));
            } catch (UniqueConstraintViolationException) {
                throw ValidationException::withMessages(['consignment_id' => __('This consignment id is already recorded for that courier.')]);
            }

            foreach ($order->items as $item) {
                ShipmentItem::query()->create([
                    'shipment_id' => $shipment->id, 'order_item_id' => $item->orderItemId, 'variant_id' => $item->variantId, 'quantity' => $item->quantity,
                ]);
            }

            ShipmentTrackingEvent::query()->create([
                'shipment_id' => $shipment->id, 'status' => $parcel->status, 'message' => $data['note'] ?? null, 'occurred_at' => $now,
            ]);
            $this->history->record($order->id, OrderHistory::MACHINE_SHIPMENT, null, $parcel->status->value, $actor,
                __('Booked with :courier, consignment :id', ['courier' => $parcel->courierName, 'id' => $parcel->consignmentId]));
            Audit::record('shipment.created', $shipment, null, [
                'order_id' => $order->id, 'courier' => $courier->code, 'courier_name' => $parcel->courierName,
                'consignment_id' => $parcel->consignmentId, 'cod_amount' => $cod->poisha,
            ]);

            ShipmentStatusChanged::dispatch(...TransitionShipment::eventArgs($shipment, $order, null, $parcel->status, $actor, $courier->code));

            return $shipment;
        }, self::ATTEMPTS);
    }

    /** What the courier should still collect: the payment amount while it is unpaid (COD `pending`), nothing once it is paid. */
    private function dueOnDelivery(int $orderId, Money $grandTotal): Money
    {
        $payment = $this->payments->forOrders([$orderId])[$orderId] ?? null;
        if ($payment === null) {
            return $grandTotal;
        }

        return in_array($payment->status, [PaymentStatus::Pending, PaymentStatus::Initiated, PaymentStatus::Processing, PaymentStatus::Failed], true)
            ? $payment->amount
            : Money::zero();
    }
}
