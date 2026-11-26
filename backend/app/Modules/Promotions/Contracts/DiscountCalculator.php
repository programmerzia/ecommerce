<?php

namespace App\Modules\Promotions\Contracts;

/**
 * PUBLIC CONTRACT of the Promotions module: what a coupon is worth on a basket. Cart shows the result
 * in its totals; Checkout recomputes it at place-order (and PRM-02 locks the usage count there).
 * Until PRM-02 the bound implementation is NullDiscountCalculator.
 */
interface DiscountCalculator
{
    public function apply(DiscountDraft $draft): DiscountResult;
}
