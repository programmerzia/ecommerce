<?php

namespace App\Modules\Promotions\Contracts;

/**
 * PUBLIC CONTRACT of the Promotions module: what a coupon is worth on a basket. Reads only. Cart shows the
 * result in its totals; Checkout recomputes it at calculate and place-order, where CouponRedemptions then takes
 * the use. Bound to Support\CouponDiscountCalculator (rules in Support\CouponRules).
 */
interface DiscountCalculator
{
    public function apply(DiscountDraft $draft): DiscountResult;
}
