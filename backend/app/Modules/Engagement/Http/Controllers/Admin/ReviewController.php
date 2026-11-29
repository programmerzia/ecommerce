<?php

namespace App\Modules\Engagement\Http\Controllers\Admin;

use App\Modules\Engagement\Actions\ModerateReview;
use App\Modules\Engagement\Actions\ReplyToReview;
use App\Modules\Engagement\Http\Requests\Admin\BulkReviewsRequest;
use App\Modules\Engagement\Http\Requests\Admin\ListReviewsRequest;
use App\Modules\Engagement\Http\Requests\Admin\ModerateReviewRequest;
use App\Modules\Engagement\Http\Requests\Admin\ReplyReviewRequest;
use App\Modules\Engagement\Http\Resources\AdminReviewResource;
use App\Modules\Engagement\Models\ProductReview;
use App\Modules\Engagement\Queries\ReviewQueries;
use App\Modules\Engagement\Support\MetaResponse;
use App\Modules\Engagement\Support\ReviewDecorator;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;

/** ENG-02 staff endpoints. */
class ReviewController
{
    public function index(ListReviewsRequest $request): JsonResponse
    {
        return MetaResponse::paginated(
            ReviewQueries::adminList($request->validated(), Pagination::perPage($request)),
            AdminReviewResource::class,
            ['counts' => ReviewQueries::statusCounts()],
        );
    }

    public function approve(ModerateReviewRequest $request, string $id, ModerateReview $action): JsonResponse
    {
        return $this->moderate($request, $id, 'approve', $action, __('Review approved'));
    }

    public function reject(ModerateReviewRequest $request, string $id, ModerateReview $action): JsonResponse
    {
        return $this->moderate($request, $id, 'reject', $action, __('Review rejected'));
    }

    public function hide(ModerateReviewRequest $request, string $id, ModerateReview $action): JsonResponse
    {
        return $this->moderate($request, $id, 'hide', $action, __('Review hidden'));
    }

    public function reply(ReplyReviewRequest $request, string $id, ReplyToReview $action): JsonResponse
    {
        $review = $action->handle($this->find($id), $request->validated(), $request->user());

        return ApiResponse::success(AdminReviewResource::make($this->decorated($review)), __('Reply saved'));
    }

    public function bulk(BulkReviewsRequest $request, ModerateReview $action): JsonResponse
    {
        $reviews = ProductReview::query()->whereIn('public_id', $request->validated('ids'))->get();
        foreach ($reviews as $review) {
            $action->handle($review, $request->validated('action'), $request->user());
        }

        return ApiResponse::success(['updated' => $reviews->count()], __('Reviews updated'));
    }

    private function moderate(ModerateReviewRequest $request, string $id, string $verb, ModerateReview $action, string $message): JsonResponse
    {
        $review = $action->handle($this->find($id), $verb, $request->user());

        return ApiResponse::success(AdminReviewResource::make($this->decorated($review)), $message);
    }

    private function find(string $id): ProductReview
    {
        return ProductReview::query()->where('public_id', $id)->firstOrFail();
    }

    private function decorated(ProductReview $review): ProductReview
    {
        ReviewDecorator::decorate(new Collection([$review]), withModerator: true);

        return $review;
    }
}
