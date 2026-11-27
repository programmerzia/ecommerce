<?php

namespace App\Modules\Orders\Http\Resources;

use App\Modules\Orders\Support\OrderPresenter;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A customer's order in a list: no address, totals block or timeline. Never any cost or staff data. */
class OrderSummaryResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'order_number' => $this->order_number,
            'status' => $this->status->value,
            'display_status' => OrderPresenter::displayStatus($this->resource),
            'payment_method' => $this->payment_method,
            'payment_status' => OrderPresenter::paymentStatus($this->resource),
            'grand_total' => $this->grand_total,
            'item_count' => $this->getRelation('items')->sum('quantity'),
            'items' => OrderPresenter::itemsCompact($this->resource),
            'placed_at' => $this->placed_at->toIso8601String(),
            'can_cancel' => OrderPresenter::canCancel($this->resource),
        ];
    }
}
