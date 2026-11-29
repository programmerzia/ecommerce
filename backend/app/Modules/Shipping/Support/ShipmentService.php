<?php

namespace App\Modules\Shipping\Support;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Shipping\Actions\TransitionShipment;
use App\Modules\Shipping\Contracts\OrderShipments;
use App\Modules\Shipping\Contracts\ShipmentEventView;
use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Modules\Shipping\Contracts\ShipmentView;
use App\Modules\Shipping\Models\Courier;
use App\Modules\Shipping\Models\Shipment;
use App\Modules\Shipping\Models\ShipmentItem;
use App\Modules\Shipping\Models\ShipmentTrackingEvent;

/** OrderShipments: the module's public face for Orders. */
class ShipmentService implements OrderShipments
{
    public function __construct(private TransitionShipment $transitions) {}

    public function forOrders(array $orderIds): array
    {
        if ($orderIds === []) {
            return [];
        }

        $shipments = Shipment::query()->whereIn('order_id', $orderIds)->with('courier:id,code')->orderBy('id')->get([
            'id', 'public_id', 'order_id', 'courier_id', 'courier_name', 'consignment_id', 'tracking_url', 'status', 'cod_amount',
            'weight_grams', 'note', 'booked_at', 'picked_up_at', 'delivered_at', 'returned_at', 'cancelled_at',
        ]);
        if ($shipments->isEmpty()) {
            return [];
        }

        $ids = $shipments->pluck('id')->all();
        $items = ShipmentItem::query()->whereIn('shipment_id', $ids)->orderBy('id')->get(['shipment_id', 'order_item_id', 'quantity'])->groupBy('shipment_id');
        $events = ShipmentTrackingEvent::query()->whereIn('shipment_id', $ids)->orderBy('id')
            ->get(['shipment_id', 'status', 'courier_status_raw', 'message', 'occurred_at'])->groupBy('shipment_id');

        $out = [];
        foreach ($shipments as $s) {
            $out[$s->order_id][] = new ShipmentView(
                id: $s->id,
                publicId: $s->public_id,
                orderId: $s->order_id,
                courierCode: $s->courier->code,
                courierName: $s->courier_name,
                consignmentId: $s->consignment_id,
                trackingUrl: $s->tracking_url,
                status: $s->status,
                codAmount: $s->cod_amount,
                weightGrams: $s->weight_grams,
                note: $s->note,
                bookedAt: $s->booked_at,
                pickedUpAt: $s->picked_up_at,
                deliveredAt: $s->delivered_at,
                returnedAt: $s->returned_at,
                cancelledAt: $s->cancelled_at,
                items: ($items[$s->id] ?? collect())->map(fn (ShipmentItem $i) => ['order_item_id' => $i->order_item_id, 'quantity' => $i->quantity])->values()->all(),
                events: ($events[$s->id] ?? collect())->map(fn (ShipmentTrackingEvent $e) => new ShipmentEventView($e->status, $e->message, $e->courier_status_raw, $e->occurred_at))->values()->all(),
            );
        }

        return $out;
    }

    public function isDispatched(int $orderId, bool $lock = false): bool
    {
        $query = Shipment::query()->where('order_id', $orderId);
        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->pluck('status')->contains(fn (ShipmentStatus $s) => $s->isDispatched());
    }

    public function cancelBeforePickup(int $orderId, Actor $actor, ?string $reason = null): int
    {
        $pending = Shipment::query()->where('order_id', $orderId)
            ->whereIn('status', [ShipmentStatus::Pending->value, ShipmentStatus::PickupRequested->value])
            ->orderBy('id')->pluck('public_id');

        $cancelled = 0;
        foreach ($pending as $publicId) {
            $cancelled += $this->transitions->handle($publicId, ShipmentStatus::Cancelled, $actor, $reason) ? 1 : 0;
        }

        return $cancelled;
    }

    public function allSettled(int $orderId): bool
    {
        $live = Shipment::query()->where('order_id', $orderId)->where('status', '!=', ShipmentStatus::Cancelled->value)->pluck('status');

        return $live->isNotEmpty() && $live->every(fn (ShipmentStatus $s) => $s === ShipmentStatus::Delivered || $s === ShipmentStatus::ReturnedToMerchant);
    }

    public function orderIdsWithShipments(?string $courierCode = null): array
    {
        return Shipment::query()->toBase()
            ->when($courierCode !== null, fn ($q) => $q->whereIn('courier_id', Courier::query()->where('code', $courierCode)->select('id')))
            ->distinct()->pluck('order_id')->map(fn ($id) => (int) $id)->all();
    }
}
