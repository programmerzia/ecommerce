<?php

namespace App\Modules\Engagement\Actions;

use App\Modules\Engagement\Enums\ReviewStatus;
use App\Modules\Engagement\Models\ProductReview;
use App\Modules\Engagement\Support\RatingSummary;
use App\Modules\Engagement\Support\ReviewImages;
use Illuminate\Support\Facades\DB;

class DeleteReview
{
    public function handle(ProductReview $review): void
    {
        DB::transaction(function () use ($review) {
            ReviewImages::deleteAll($review);
            $review->delete();

            if ($review->status === ReviewStatus::Approved) {
                RatingSummary::sync($review->product_id);
            }
        }, 3);
    }
}
