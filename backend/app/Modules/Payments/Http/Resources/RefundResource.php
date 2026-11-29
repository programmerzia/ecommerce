<?php

namespace App\Modules\Payments\Http\Resources;

use App\Modules\Orders\Contracts\OrderReference;
use App\Modules\Payments\Contracts\RefundView;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A refund for staff. The resource is a RefundView, or a list row (`['refund' => RefundView, 'order' => ?OrderReference,
 * 'return_id' => ?string, 'staff_name' => ?string]`).
 */
class RefundResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        if ($this->resource instanceof RefundView) {
            return $this->resource->toArray();
        }

        /** @var RefundView $refund */
        $refund = $this->resource['refund'];
        /** @var OrderReference|null $order */
        $order = $this->resource['order'];

        return [
            ...$refund->toArray(),
            'staff_name' => $this->resource['staff_name'],
            'order' => $order === null ? null : [
                'id' => $order->publicId, 'order_number' => $order->orderNumber, 'customer_name' => $order->customerName, 'customer_phone' => $order->customerPhone,
            ],
            'return_id' => $this->resource['return_id'],
        ];
    }
}
