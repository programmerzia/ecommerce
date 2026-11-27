<?php

namespace App\Modules\Promotions\Http\Controllers\Admin;

use App\Modules\Promotions\Actions\CreateCoupon;
use App\Modules\Promotions\Actions\DeleteCoupon;
use App\Modules\Promotions\Actions\SetCouponActive;
use App\Modules\Promotions\Actions\UpdateCoupon;
use App\Modules\Promotions\Http\Requests\ListCouponsRequest;
use App\Modules\Promotions\Http\Requests\StoreCouponRequest;
use App\Modules\Promotions\Http\Requests\UpdateCouponRequest;
use App\Modules\Promotions\Http\Resources\AdminCouponResource;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Queries\CouponQueries;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;

/** PRM-01 staff endpoints: validated input -> one Action (or query) -> Resource. */
class CouponController
{
    public function index(ListCouponsRequest $request): JsonResponse
    {
        return ApiResponse::paginated(CouponQueries::adminList($request->validated(), Pagination::perPage($request)), AdminCouponResource::class);
    }

    public function store(StoreCouponRequest $request, CreateCoupon $action): JsonResponse
    {
        return ApiResponse::created(AdminCouponResource::make($action->handle($request->validated())), __('Coupon created'));
    }

    public function show(Coupon $coupon): JsonResponse
    {
        return ApiResponse::success(AdminCouponResource::make($coupon->load('scopes')));
    }

    public function update(UpdateCouponRequest $request, Coupon $coupon, UpdateCoupon $action): JsonResponse
    {
        return ApiResponse::success(AdminCouponResource::make($action->handle($coupon, $request->validated())), __('Coupon updated'));
    }

    public function activate(Coupon $coupon, SetCouponActive $action): JsonResponse
    {
        return ApiResponse::success(AdminCouponResource::make($action->handle($coupon, true)), __('Coupon activated'));
    }

    public function deactivate(Coupon $coupon, SetCouponActive $action): JsonResponse
    {
        return ApiResponse::success(AdminCouponResource::make($action->handle($coupon, false)), __('Coupon deactivated'));
    }

    public function destroy(Coupon $coupon, DeleteCoupon $action): JsonResponse
    {
        $action->handle($coupon);

        return ApiResponse::success(null, __('Coupon deleted'));
    }
}
