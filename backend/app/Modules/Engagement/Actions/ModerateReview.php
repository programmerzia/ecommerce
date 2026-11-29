<?php

namespace App\Modules\Engagement\Actions;

use App\Modules\Engagement\Enums\ReviewStatus;
use App\Modules\Engagement\Models\ProductReview;
use App\Modules\Engagement\Support\RatingSummary;
use App\Platform\Audit\Audit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/** Approve, reject or hide a review (ENG-02). The product rating follows in the same transaction. */
class ModerateReview
{
    public const ACTIONS = ['approve' => ReviewStatus::Approved, 'reject' => ReviewStatus::Rejected, 'hide' => ReviewStatus::Hidden];

    public function handle(ProductReview $review, string $action, Model $staff): ProductReview
    {
        $target = self::ACTIONS[$action];

        return DB::transaction(function () use ($review, $target, $staff) {
            $review = ProductReview::query()->lockForUpdate()->findOrFail($review->id);
            $old = $review->status;

            if ($old !== $target) {
                $review->update(['status' => $target, 'moderated_by' => $staff->getKey(), 'moderated_at' => now()]);
                Audit::record('review.'.$target->value, $review, ['status' => $old->value], ['status' => $target->value]);

                if ($old === ReviewStatus::Approved || $target === ReviewStatus::Approved) {
                    RatingSummary::sync($review->product_id);
                }
            }

            return $review->refresh();
        }, 3);
    }
}
