<?php

namespace App\Modules\Orders\Http\Resources;

use App\Modules\Orders\Support\OrderPresenter;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One order as its customer (or a guest holding the order number and phone) sees it. Never exposes
 * `purchase_cost`, staff notes, staff ids or audit data; the timeline carries no actors.
 */
class OrderResource extends JsonResource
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
            'customer' => ['name' => $this->customer_name, 'phone' => $this->customer_phone, 'email' => $this->customer_email],
            'items' => OrderPresenter::items($this->resource),
            'item_count' => $this->getRelation('items')->sum('quantity'),
            'address' => OrderPresenter::address($this->resource),
            ...OrderPresenter::totals($this->resource),
            'coupon_code' => $this->coupon_code,
            'delivery_zone_code' => $this->delivery_zone_code,
            'note' => $this->customer_note,
            'payment' => OrderPresenter::payment($this->resource),
            'shipments' => OrderPresenter::shipments($this->resource),
            'timeline' => OrderPresenter::timeline($this->resource),
            'placed_at' => $this->placed_at->toIso8601String(),
            'confirmed_at' => $this->confirmed_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'cancel_reason' => $this->cancel_reason,
            'can_cancel' => OrderPresenter::canCancel($this->resource),
            'return_eligible_until' => OrderPresenter::returnEligibleUntil($this->resource),
        ];
    }
}
