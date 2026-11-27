<?php

namespace App\Modules\Promotions\Http\Controllers;

use App\Modules\Promotions\Http\Resources\PublicCouponResource;
use App\Modules\Promotions\Queries\CouponQueries;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** GET /coupons: the public offers list. */
class CouponController
{
    public function index(): JsonResponse
    {
        return ApiResponse::success(PublicCouponResource::collection(CouponQueries::publicList()));
    }
}
