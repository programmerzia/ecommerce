<?php

namespace App\Modules\Engagement\Actions;

use App\Modules\Engagement\Models\ProductReview;
use App\Platform\Audit\Audit;
use Illuminate\Database\Eloquent\Model;

/** The seller's public reply under a review. Sending it again replaces the previous reply. */
class ReplyToReview
{
    /** @param  array{reply_en?: ?string, reply_bn?: ?string}  $data  validated by ReplyReviewRequest */
    public function handle(ProductReview $review, array $data, Model $staff): ProductReview
    {
        $review->update([
            'reply_en' => $data['reply_en'] ?? null,
            'reply_bn' => $data['reply_bn'] ?? null,
            'replied_at' => now(),
            'replied_by' => $staff->getKey(),
        ]);
        Audit::record('review.replied', $review, null, ['reply_en' => $review->reply_en, 'reply_bn' => $review->reply_bn]);

        return $review->refresh();
    }
}
