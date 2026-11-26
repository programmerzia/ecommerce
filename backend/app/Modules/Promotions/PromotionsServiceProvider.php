<?php

namespace App\Modules\Promotions;

use App\Modules\Promotions\Contracts\DiscountCalculator;
use App\Modules\Promotions\Support\NullDiscountCalculator;
use App\Platform\Modules\ModuleServiceProvider;

class PromotionsServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        // PRM-02 replaces the null calculator with the coupon-backed one.
        $this->app->bind(DiscountCalculator::class, NullDiscountCalculator::class);
    }
}
