<?php

namespace App\Modules\Shipping\Http\Resources;

use App\Modules\Shipping\Contracts\ShipmentEventView;
use App\Modules\Shipping\Support\ShipmentDetail;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One shipment for staff, with its order and the internal note and messages.
 *
 * @property ShipmentDetail $resource
 */
class AdminShipmentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $s = $this->resource->shipment;
        $o = $this->resource->order;

        return [
            'id' => $s->publicId,
            'order' => ['id' => $o->publicId, 'order_number' => $o->orderNumber, 'status' => $o->status->value],
            'courier' => $s->courierCode,
            'courier_name' => $s->courierName,
            'consignment_id' => $s->consignmentId,
            'tracking_url' => $s->trackingUrl,
            'status' => $s->status->value,
            'cod_amount' => $s->codAmount,
            'weight_grams' => $s->weightGrams,
            'note' => $s->note,
            'items' => $s->items,
            'events' => array_map(fn (ShipmentEventView $e) => [
                'status' => $e->status->value,
                'message' => $e->message,
                'courier_status_raw' => $e->courierStatusRaw,
                'occurred_at' => $e->occurredAt->toIso8601String(),
            ], $s->events),
            'booked_at' => $s->bookedAt->toIso8601String(),
            'picked_up_at' => $s->pickedUpAt?->toIso8601String(),
            'delivered_at' => $s->deliveredAt?->toIso8601String(),
            'returned_at' => $s->returnedAt?->toIso8601String(),
            'cancelled_at' => $s->cancelledAt?->toIso8601String(),
        ];
    }
}
