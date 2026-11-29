<?php

namespace App\Modules\Promotions;

use App\Modules\Promotions\Contracts\CouponRedemptions;
use App\Modules\Promotions\Contracts\CouponReports;
use App\Modules\Promotions\Contracts\DiscountCalculator;
use App\Modules\Promotions\Queries\CouponReportQueries;
use App\Modules\Promotions\Support\CouponDiscountCalculator;
use App\Modules\Promotions\Support\CouponRedemptionService;
use App\Platform\Modules\ModuleServiceProvider;

class PromotionsServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(DiscountCalculator::class, CouponDiscountCalculator::class);   // PRM-02
        $this->app->bind(CouponReports::class, CouponReportQueries::class);   // RPT-02
        $this->app->bind(CouponRedemptions::class, CouponRedemptionService::class);     // PRM-03
    }
}
