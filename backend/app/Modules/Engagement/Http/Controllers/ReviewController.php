<?php

namespace App\Modules\Engagement\Http\Controllers;

use App\Modules\Catalog\Contracts\ProductRatings;
use App\Modules\Engagement\Actions\DeleteReview;
use App\Modules\Engagement\Actions\SubmitReview;
use App\Modules\Engagement\Actions\UpdateReview;
use App\Modules\Engagement\Http\Requests\ListProductReviewsRequest;
use App\Modules\Engagement\Http\Requests\ReviewRequest;
use App\Modules\Engagement\Http\Resources\MyReviewResource;
use App\Modules\Engagement\Http\Resources\ReviewResource;
use App\Modules\Engagement\Models\ProductReview;
use App\Modules\Engagement\Queries\ReviewQueries;
use App\Modules\Engagement\Support\MetaResponse;
use App\Modules\Engagement\Support\RatingSummary;
use App\Modules\Engagement\Support\ReviewDecorator;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** ENG-01. Customer routes always query through the signed-in customer: another customer's review is a 404. */
class ReviewController
{
    /** Public: approved reviews of an active product, with the rating summary in `meta`. */
    public function forProduct(ListProductReviewsRequest $request, string $slug, ProductRatings $products): JsonResponse
    {
        $productId = $products->activeProductIdBySlug($slug) ?? abort(404);
        $page = ReviewQueries::forProduct($productId, $request->validated(), Pagination::perPage($request));
        $summary = RatingSummary::for($productId);

        return MetaResponse::paginated($page, ReviewResource::class, [
            'average' => (float) $summary['average'],
            'rating_count' => $summary['count'],
            'breakdown' => $summary['breakdown'],
        ]);
    }

    public function mine(Request $request): JsonResponse
    {
        return ApiResponse::success(MyReviewResource::collection(ReviewQueries::mine($request->user()->id)));
    }

    public function eligible(Request $request): JsonResponse
    {
        return ApiResponse::success(ReviewQueries::eligible($request->user()->id));
    }

    public function store(ReviewRequest $request, int $id, SubmitReview $action): JsonResponse
    {
        $review = $action->handle($request->user(), $id, $request->validated());

        return ApiResponse::created(MyReviewResource::make($this->decorated($review)), __('Thank you for your review'));
    }

    public function update(ReviewRequest $request, string $id, UpdateReview $action): JsonResponse
    {
        $review = $action->handle($request->user(), $this->own($request, $id), $request->validated());

        return ApiResponse::success(MyReviewResource::make($this->decorated($review)), __('Review updated'));
    }

    public function destroy(Request $request, string $id, DeleteReview $action): JsonResponse
    {
        $action->handle($this->own($request, $id));

        return ApiResponse::success(null, __('Review deleted'));
    }

    private function own(Request $request, string $id): ProductReview
    {
        return ProductReview::query()->where('customer_id', $request->user()->id)->where('public_id', $id)->firstOrFail();
    }

    private function decorated(ProductReview $review): ProductReview
    {
        ReviewDecorator::decorate(new Collection([$review]), withReviewer: false);

        return $review;
    }
}
