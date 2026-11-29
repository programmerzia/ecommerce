<?php

namespace App\Modules\Engagement\Http\Resources;

use App\Modules\Engagement\Support\ReviewerName;
use App\Platform\Media\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A review as the public sees it: masked name, verified flag, photos, the seller's reply. Never the status. */
class ReviewResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'rating' => $this->rating,
            'title' => $this->title,
            'body' => $this->body,
            'reviewer' => ReviewerName::mask($this->getAttribute('reviewer_name')),
            'verified_purchase' => $this->order_item_id !== null,
            'images' => self::images($this->images),
            'reply' => self::reply($this->resource),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }

    /** @return list<array{url: ?string, thumbnail_url: ?string}> */
    public static function images($images): array
    {
        return $images->map(fn ($i) => ['url' => Media::url($i->path), 'thumbnail_url' => Media::thumbnailUrl($i->path)])->values()->all();
    }

    /** @return array{body_en: ?string, body_bn: ?string, replied_at: ?string}|null */
    public static function reply($review): ?array
    {
        if ($review->reply_en === null && $review->reply_bn === null) {
            return null;
        }

        return ['body_en' => $review->reply_en, 'body_bn' => $review->reply_bn, 'replied_at' => $review->replied_at?->toIso8601String()];
    }
}
