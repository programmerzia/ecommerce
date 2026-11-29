<?php

namespace App\Modules\Engagement\Support;

use App\Modules\Catalog\Contracts\ProductRatings;
use App\Modules\Engagement\Enums\ReviewStatus;
use App\Modules\Engagement\Models\ProductReview;

/** The rating numbers of a product, computed from its approved reviews only. */
final class RatingSummary
{
    /**
     * Average (two places), count and the 5..1 histogram.
     *
     * @return array{average: string, count: int, breakdown: array<int, int>}
     */
    public static function for(int $productId): array
    {
        $rows = ProductReview::query()->toBase()->where('product_id', $productId)->where('status', ReviewStatus::Approved->value)
            ->selectRaw('rating, count(*) as total')->groupBy('rating')->pluck('total', 'rating');

        $breakdown = [];
        $sum = 0;
        $count = 0;
        foreach ([5, 4, 3, 2, 1] as $stars) {
            $n = (int) ($rows[$stars] ?? 0);
            $breakdown[$stars] = $n;
            $sum += $stars * $n;
            $count += $n;
        }

        // Integer maths, rounded half up to two places: no float ever touches the stored value.
        $hundredths = $count === 0 ? 0 : intdiv($sum * 200 + $count, 2 * $count);

        return ['average' => sprintf('%d.%02d', intdiv($hundredths, 100), $hundredths % 100), 'count' => $count, 'breakdown' => $breakdown];
    }

    /** Writes the product's `rating_avg` and `rating_count` through Catalog. Call it inside the transaction that changed a review. */
    public static function sync(int $productId): void
    {
        $s = self::for($productId);
        app(ProductRatings::class)->updateRating($productId, $s['average'], $s['count']);
    }
}
