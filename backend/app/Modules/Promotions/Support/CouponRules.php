<?php

namespace App\Modules\Promotions\Support;

use App\Modules\Promotions\Contracts\DiscountResult;
use App\Modules\Promotions\Enums\CouponType;
use App\Platform\Money\Money;
use Carbon\CarbonInterface;

/**
 * PRM-02: what a coupon is worth on a basket. Pure: no database, no clock (the caller passes `now` and the facts
 * it looked up). Integer poisha throughout; the percentage is Money::percentage (integer, half up), never a float.
 *
 * Checked in this order, the first failure wins (each has its own code):
 *
 *   unknown or switched off               COUPON_INVALID
 *   now < starts_at                       COUPON_NOT_STARTED
 *   now >= ends_at                        COUPON_EXPIRED
 *   used_count >= usage_limit             COUPON_USAGE_LIMIT
 *   first_order_only and ordered before   COUPON_FIRST_ORDER_ONLY      (skipped when not known: null)
 *   own uses >= usage_limit_per_customer  COUPON_CUSTOMER_LIMIT        (skipped when not known: null)
 *   scoped and no line in scope           COUPON_NOT_APPLICABLE
 *   subtotal < min_order_amount           COUPON_MIN_SPEND             (the whole cart subtotal, before discount)
 *
 *   eligible  = lines whose product is in the product scope, or one of whose categories (or their ancestors) is in
 *               the category scope; every line when the coupon has no scope
 *   fixed      discount = min(value, eligible subtotal)
 *   percentage discount = min(eligible subtotal x value_bps / 10000, max_discount_amount, eligible subtotal)
 *   free_delivery        discount = 0, freeDelivery = true
 */
final class CouponRules
{
    /**
     * @param  list<CouponLine>  $lines  buyable lines only
     * @param  bool|null  $hasOrderedBefore  null = unknown (no customer and no phone yet)
     * @param  int|null  $ownUses  this customer's / phone's unreleased redemptions; null = unknown
     */
    public function evaluate(?CouponTerms $c, array $lines, Money $subtotal, CarbonInterface $now, ?bool $hasOrderedBefore = null, ?int $ownUses = null): DiscountResult
    {
        if ($c === null || ! $c->isActive) {
            return DiscountResult::rejected('COUPON_INVALID', __('This coupon code is not valid.'));
        }
        if ($c->startsAt !== null && $now->lessThan($c->startsAt)) {
            return DiscountResult::rejected('COUPON_NOT_STARTED', __('This coupon is not active yet.'), ['starts_at' => $c->startsAt->toIso8601String()]);
        }
        if ($c->endsAt !== null && $now->greaterThanOrEqualTo($c->endsAt)) {
            return DiscountResult::rejected('COUPON_EXPIRED', __('This coupon has expired.'), ['ends_at' => $c->endsAt->toIso8601String()]);
        }
        if ($c->usageLimit !== null && $c->usedCount >= $c->usageLimit) {
            return DiscountResult::rejected('COUPON_USAGE_LIMIT', __('This coupon has been fully used.'));
        }
        if ($c->firstOrderOnly && $hasOrderedBefore === true) {
            return DiscountResult::rejected('COUPON_FIRST_ORDER_ONLY', __('This coupon is only for your first order.'));
        }
        if ($c->usageLimitPerCustomer !== null && $ownUses !== null && $ownUses >= $c->usageLimitPerCustomer) {
            return DiscountResult::rejected('COUPON_CUSTOMER_LIMIT', __('You have already used this coupon the maximum number of times.'), [
                'usage_limit_per_customer' => $c->usageLimitPerCustomer,
            ]);
        }

        $eligible = $c->isScoped() ? array_values(array_filter($lines, fn (CouponLine $l) => $this->inScope($c, $l))) : $lines;
        if ($eligible === []) {
            return DiscountResult::rejected('COUPON_NOT_APPLICABLE', __('This coupon does not apply to the items in your cart.'));
        }

        $min = $c->minOrderAmount ?? Money::zero();
        if (! $subtotal->greaterThanOrEqual($min)) {
            return DiscountResult::rejected('COUPON_MIN_SPEND', __('Spend at least :amount to use this coupon.', ['amount' => '৳'.$min->toDecimal()]), [
                'min_order_amount' => $min,
                'short_by' => $min->minus($subtotal),
            ]);
        }

        $base = array_reduce($eligible, fn (Money $c, CouponLine $l) => $c->plus($l->lineTotal), Money::zero());
        $ids = $c->isScoped() ? array_values(array_unique(array_map(fn (CouponLine $l) => $l->variantId, $eligible))) : null;

        $discount = match ($c->type) {
            CouponType::Fixed => ($c->value ?? Money::zero())->min($base),
            CouponType::Percentage => $this->percentage($base, $c),
            CouponType::FreeDelivery => Money::zero(),
        };
        $discount = $discount->isNegative() ? Money::zero() : $discount;

        return new DiscountResult(
            valid: true,
            discount: $discount,
            freeDelivery: $c->type === CouponType::FreeDelivery,
            eligibleVariantIds: $ids,
        );
    }

    private function percentage(Money $base, CouponTerms $c): Money
    {
        $off = $base->percentage(max(0, min(10000, $c->valueBps ?? 0)));
        if ($c->maxDiscount !== null) {
            $off = $off->min($c->maxDiscount);
        }

        return $off->min($base);
    }

    private function inScope(CouponTerms $c, CouponLine $l): bool
    {
        return in_array($l->productId, $c->productIds, true)
            || array_intersect($l->categoryIds, $c->categoryIds) !== [];
    }
}
