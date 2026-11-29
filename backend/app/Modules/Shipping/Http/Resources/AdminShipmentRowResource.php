<?php

namespace App\Modules\Shipping\Http\Resources;

use App\Modules\Orders\Contracts\OrderReference;
use App\Modules\Shipping\Models\Shipment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One row of GET /admin/shipments. The controller sets `order` (an OrderReference or null) on the model.
 *
 * @property Shipment $resource
 */
class AdminShipmentRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $s = $this->resource;
        /** @var OrderReference|null $o */
        $o = $s->getAttribute('order_reference');

        return [
            'id' => $s->public_id,
            'order' => $o === null ? null : [
                'id' => $o->publicId,
                'order_number' => $o->orderNumber,
                'status' => $o->status->value,
                'customer_name' => $o->customerName,
                'customer_phone' => $o->customerPhone,
                'delivery_zone_code' => $o->deliveryZoneCode,
            ],
            'courier' => $s->courier->code,
            'courier_name' => $s->courier_name,
            'consignment_id' => $s->consignment_id,
            'tracking_url' => $s->tracking_url,
            'status' => $s->status->value,
            'cod_amount' => $s->cod_amount,
            'cod_settled' => (bool) $s->getAttribute('cod_settled'),
            'booked_at' => $s->booked_at->toIso8601String(),
            'picked_up_at' => $s->picked_up_at?->toIso8601String(),
            'delivered_at' => $s->delivered_at?->toIso8601String(),
        ];
    }
}
