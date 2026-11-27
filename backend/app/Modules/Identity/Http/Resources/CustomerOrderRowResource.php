<?php

namespace App\Modules\Identity\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** One order in a customer's history (from Orders' CustomerOrderRow). */
class CustomerOrderRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_number' => $this->orderNumber,
            'status' => $this->status->value,
            'payment_method' => $this->paymentMethod,
            'grand_total' => $this->grandTotal,
            'placed_at' => $this->placedAt->toIso8601String(),
        ];
    }
}
