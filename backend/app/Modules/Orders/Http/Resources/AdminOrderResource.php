<?php

namespace App\Modules\Orders\Http\Resources;

use App\Modules\Identity\Contracts\StaffDirectory;
use App\Modules\Orders\Support\OrderPresenter;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** One order for staff: the customer view plus the full history with actors and the internal notes. */
class AdminOrderResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $history = $this->getRelation('history');
        $notes = $this->relationLoaded('notes') ? $this->getRelation('notes') : collect();

        $staffIds = $notes->pluck('staff_id')
            ->merge($history->where('actor_type', 'staff')->pluck('actor_id'))->push($this->risk?->reviewed_by)->filter()->unique()->values()->all();
        $names = app(StaffDirectory::class)->names($staffIds);

        return [
            'id' => $this->public_id,
            'order_number' => $this->order_number,
            'status' => $this->status->value,
            'display_status' => OrderPresenter::displayStatus($this->resource),
            'channel' => $this->channel,
            'customer_id' => $this->customer_id,   // null = guest order
            'customer' => ['name' => $this->customer_name, 'phone' => $this->customer_phone, 'email' => $this->customer_email],
            'payment_method' => $this->payment_method,
            'payment_status' => OrderPresenter::paymentStatus($this->resource),
            'items' => OrderPresenter::items($this->resource),
            'item_count' => $this->getRelation('items')->sum('quantity'),
            'address' => OrderPresenter::address($this->resource),
            ...OrderPresenter::totals($this->resource),
            'coupon_code' => $this->coupon_code,
            'delivery_zone_code' => $this->delivery_zone_code,
            'customer_note' => $this->customer_note,
            'payment' => OrderPresenter::payment($this->resource),
            'shipments' => OrderPresenter::adminShipments($this->resource),
            'timeline' => OrderPresenter::timeline($this->resource),
            'history' => $history->map(fn ($h) => [
                'machine' => $h->machine,
                'from_status' => $h->from_status,
                'to_status' => $h->to_status,
                'actor_type' => $h->actor_type,
                'actor_id' => $h->actor_id,
                'actor_name' => $h->actor_type === 'staff' ? ($names[$h->actor_id] ?? null) : null,
                'note' => $h->note,
                'created_at' => $h->created_at->toIso8601String(),
            ])->values()->all(),
            'notes' => $notes->map(fn ($n) => [
                'id' => $n->id,
                'body' => $n->body,
                'staff_id' => $n->staff_id,
                'staff_name' => $names[$n->staff_id] ?? null,
                'created_at' => $n->created_at->toIso8601String(),
            ])->values()->all(),
            'placed_at' => $this->placed_at->toIso8601String(),
            'confirmed_at' => $this->confirmed_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'cancel_reason' => $this->cancel_reason,
            'can_cancel' => OrderPresenter::canCancel($this->resource),
            'return_eligible_until' => OrderPresenter::returnEligibleUntil($this->resource),
            'refunds' => OrderPresenter::refunds($this->resource),
            'needs_review' => $this->needsReview(),
            'risk' => $this->risk === null ? null : [
                'decision' => $this->risk->decision,
                'reasons' => $this->risk->reasons,
                'order_total' => $this->risk->order_total,
                'review_threshold' => $this->risk->review_threshold,
                'reviewed_at' => $this->risk->reviewed_at?->toIso8601String(),
                'reviewed_by' => $this->risk->reviewed_by,
                'reviewed_by_name' => $this->risk->reviewed_by === null ? null : ($names[$this->risk->reviewed_by] ?? null),
                'review_note' => $this->risk->review_note,
            ],
        ];
    }
}
