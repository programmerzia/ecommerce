<?php

namespace App\Modules\Engagement\Http\Resources;

use Illuminate\Http\Request;

class AdminReviewResource extends ReviewResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'rating' => $this->rating,
            'title' => $this->title,
            'body' => $this->body,
            'status' => $this->status->value,
            'verified_purchase' => $this->order_item_id !== null,
            'product' => ['id' => $this->product_id] + ($this->getAttribute('product') ?? []),
            'customer' => ['id' => $this->customer_id, 'name' => $this->getAttribute('reviewer_name')],
            'images' => self::images($this->images),
            'reply' => self::reply($this->resource),
            'moderated_by' => $this->moderated_by === null ? null : ['id' => $this->moderated_by, 'name' => $this->getAttribute('moderator_name')],
            'moderated_at' => $this->moderated_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
