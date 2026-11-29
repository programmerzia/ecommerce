<?php

namespace App\Modules\Engagement\Support;

use App\Modules\Catalog\Contracts\ProductRatings;
use App\Modules\Engagement\Models\ProductReview;
use App\Modules\Identity\Contracts\CustomerDirectory;
use App\Modules\Identity\Contracts\StaffDirectory;
use Illuminate\Database\Eloquent\Collection;

/**
 * Loads what a review list needs from other modules, one query each for the whole page, and hangs it on the models as
 * plain attributes (`product`, `reviewer_name`, `moderator_name`) for the resources.
 */
final class ReviewDecorator
{
    /**
     * @param  Collection<int, ProductReview>  $reviews
     * @return Collection<int, ProductReview>
     */
    public static function decorate(Collection $reviews, bool $withProduct = true, bool $withReviewer = true, bool $withModerator = false): Collection
    {
        $reviews->loadMissing('images');

        $products = $withProduct ? app(ProductRatings::class)->summaries($reviews->pluck('product_id')->unique()->values()->all()) : [];
        $names = $withReviewer ? app(CustomerDirectory::class)->names($reviews->pluck('customer_id')->unique()->values()->all()) : [];
        $staff = $withModerator ? app(StaffDirectory::class)->names($reviews->pluck('moderated_by')->filter()->unique()->values()->all()) : [];

        foreach ($reviews as $review) {
            $review->setAttribute('product', $products[$review->product_id] ?? null);
            $review->setAttribute('reviewer_name', $names[$review->customer_id] ?? null);
            $review->setAttribute('moderator_name', $staff[$review->moderated_by] ?? null);
        }

        return $reviews;
    }
}
