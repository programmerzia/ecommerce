<?php

namespace App\Modules\Orders\Http\Resources;

use App\Modules\Orders\Support\OrderPresenter;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** One row of the admin order list. */
class AdminOrderRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'order_number' => $this->order_number,
            'status' => $this->status->value,
            'display_status' => OrderPresenter::displayStatus($this->resource),
            'customer_name' => $this->customer_name,
            'customer_phone' => $this->customer_phone,
            'payment_method' => $this->payment_method,
            'payment_status' => OrderPresenter::paymentStatus($this->resource),
            'delivery_zone_code' => $this->delivery_zone_code,
            'channel' => $this->channel,
            'item_count' => (int) $this->item_count,
            'grand_total' => $this->grand_total,
            'needs_review' => $this->needsReview(),
            'risk_reasons' => $this->needsReview() ? $this->risk->reasons : [],
            'placed_at' => $this->placed_at->toIso8601String(),
        ];
    }
}
