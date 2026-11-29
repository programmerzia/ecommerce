<?php

namespace App\Modules\Reporting\Http\Controllers\Admin;

use App\Modules\Reporting\Http\Requests\ReportRequest;
use App\Modules\Reporting\Queries\CategoryBrandReport;
use App\Modules\Reporting\Queries\CodReport;
use App\Modules\Reporting\Queries\CouponReport;
use App\Modules\Reporting\Queries\CustomerReport;
use App\Modules\Reporting\Queries\InventoryReport;
use App\Modules\Reporting\Queries\OrderReport;
use App\Modules\Reporting\Queries\ProductReport;
use App\Modules\Reporting\Queries\SalesReport;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** RPT-02, RPT-03: the report endpoints. Each is one cached query class; the controller only passes the validated filters. */
class ReportController
{
    public function sales(ReportRequest $request): JsonResponse
    {
        return ApiResponse::success(SalesReport::get($request->range(), $request->input('group', 'day')));
    }

    public function products(ReportRequest $request): JsonResponse
    {
        return ApiResponse::success(ProductReport::get($request->range(), $request->only(['group_by', 'category_id', 'brand_id', 'sort', 'limit'])));
    }

    public function categories(ReportRequest $request): JsonResponse
    {
        return ApiResponse::success(CategoryBrandReport::get($request->range(), 'category'));
    }

    public function brands(ReportRequest $request): JsonResponse
    {
        return ApiResponse::success(CategoryBrandReport::get($request->range(), 'brand'));
    }

    public function customers(ReportRequest $request): JsonResponse
    {
        return ApiResponse::success(CustomerReport::get($request->range(), (int) $request->input('limit', 10)));
    }

    public function orders(ReportRequest $request): JsonResponse
    {
        return ApiResponse::success(OrderReport::get($request->range()));
    }

    public function inventory(ReportRequest $request): JsonResponse
    {
        return ApiResponse::success(InventoryReport::get($request->range(), (int) $request->input('slow_days', 30), (int) $request->input('limit', 50)));
    }

    public function cod(ReportRequest $request): JsonResponse
    {
        return ApiResponse::success(CodReport::get($request->range()));
    }

    public function coupons(ReportRequest $request): JsonResponse
    {
        return ApiResponse::success(CouponReport::get($request->range()));
    }
}
