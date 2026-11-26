<?php

namespace App\Modules\Promotions\Support;

use App\Modules\Promotions\Contracts\DiscountCalculator;
use App\Modules\Promotions\Contracts\DiscountDraft;
use App\Modules\Promotions\Contracts\DiscountResult;

/** Stand-in until coupons exist (PRM-02 swaps the binding): no code is accepted, no discount is given. */
class NullDiscountCalculator implements DiscountCalculator
{
    public function apply(DiscountDraft $draft): DiscountResult
    {
        if ($draft->couponCode === null || $draft->couponCode === '') {
            return DiscountResult::none();
        }

        return DiscountResult::rejected('COUPON_INVALID', __('Coupons are not available yet.'));
    }
}
