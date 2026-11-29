<?php

namespace App\Modules\Engagement\Actions;

use App\Modules\Engagement\Enums\ReviewStatus;
use App\Modules\Engagement\Models\ProductReview;
use App\Modules\Engagement\Support\RatingSummary;
use App\Modules\Engagement\Support\ReviewImages;
use App\Modules\Orders\Contracts\DeliveredOrderItems;
use App\Platform\Http\ApiException;
use App\Platform\Settings\Settings;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/** A customer reviews a line of a delivered order, once (ENG-01). */
class SubmitReview
{
    public function __construct(private DeliveredOrderItems $delivered) {}

    /** @param  array{rating: int, title?: ?string, body: string, image_ids?: list<string>}  $data  validated by SubmitReviewRequest */
    public function handle(Model $customer, int $orderItemId, array $data): ProductReview
    {
        $item = $this->delivered->find($customer->getKey(), $orderItemId);
        if ($item === null) {
            throw new ApiException('REVIEW_NOT_ELIGIBLE', __('You can review a product after your order is delivered'), 422);
        }

        try {
            return DB::transaction(function () use ($customer, $item, $data) {
                $autoApprove = (bool) Settings::get('reviews_auto_approve');

                $review = ProductReview::create([
                    'product_id' => $item->productId,
                    'customer_id' => $customer->getKey(),
                    'order_item_id' => $item->orderItemId,
                    'rating' => $data['rating'],
                    'title' => $data['title'] ?? null,
                    'body' => $data['body'],
                    'status' => $autoApprove ? ReviewStatus::Approved : ReviewStatus::Pending,
                ]);

                ReviewImages::replace($review, $customer, $data['image_ids'] ?? []);

                if ($autoApprove) {
                    RatingSummary::sync($item->productId);
                }

                return $review->refresh();
            }, 3);
        } catch (UniqueConstraintViolationException) {
            throw new ApiException('REVIEW_ALREADY_EXISTS', __('You already reviewed this item'), 409);
        }
    }
}
