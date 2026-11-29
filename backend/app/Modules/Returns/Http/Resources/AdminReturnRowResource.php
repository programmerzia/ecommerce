<?php

namespace App\Modules\Returns\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** One row of GET /admin/returns. */
class AdminReturnRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'return_number' => $this->return_number,
            'status' => $this->status->value,
            'order' => ['id' => $this->order_public_id, 'order_number' => $this->order_number],
            'customer_id' => $this->customer_id,
            'customer_phone' => $this->customer_phone,
            'item_count' => (int) $this->getRelation('items')->sum('quantity'),
            'refund_total' => $this->refund_total,
            'refund_method' => $this->refund_method,
            'created_at' => $this->created_at->toIso8601String(),
            'received_at' => $this->received_at?->toIso8601String(),
            'refunded_at' => $this->refunded_at?->toIso8601String(),
        ];
    }
}
