<?php

namespace App\Modules\Engagement\Actions;

use App\Modules\Engagement\Enums\ReviewStatus;
use App\Modules\Engagement\Models\ProductReview;
use App\Modules\Engagement\Support\RatingSummary;
use App\Modules\Engagement\Support\ReviewImages;
use App\Platform\Settings\Settings;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * The owner edits a review. An approved review goes back to the moderator (unless reviews are auto-approved), a
 * rejected one is resubmitted, a hidden one stays hidden: only staff can bring it back.
 */
class UpdateReview
{
    /** @param  array{rating: int, title?: ?string, body: string, image_ids?: list<string>}  $data */
    public function handle(Model $customer, ProductReview $review, array $data): ProductReview
    {
        return DB::transaction(function () use ($customer, $review, $data) {
            $review = ProductReview::query()->lockForUpdate()->findOrFail($review->id);
            $was = $review->status;

            $status = match ($was) {
                ReviewStatus::Hidden => ReviewStatus::Hidden,
                default => (bool) Settings::get('reviews_auto_approve') ? ReviewStatus::Approved : ReviewStatus::Pending,
            };

            $review->update([
                'rating' => $data['rating'],
                'title' => $data['title'] ?? null,
                'body' => $data['body'],
                'status' => $status,
            ]);

            if (array_key_exists('image_ids', $data)) {
                ReviewImages::replace($review, $customer, $data['image_ids']);
            }

            // The rating counts approved reviews only: recompute when this one was or is approved (its stars may have changed).
            if ($was === ReviewStatus::Approved || $status === ReviewStatus::Approved) {
                RatingSummary::sync($review->product_id);
            }

            return $review->refresh();
        }, 3);
    }
}
