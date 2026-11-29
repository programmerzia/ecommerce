<?php

namespace App\Modules\Engagement\Http\Resources;

use Illuminate\Http\Request;

/** The owner's view of their own review: the public fields plus the moderation status and the product. */
class MyReviewResource extends ReviewResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return parent::toArray($request) + [
            'status' => $this->status->value,
            'order_item_id' => $this->order_item_id,
            'product' => $this->getAttribute('product'),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
