<?php

namespace App\Modules\Promotions\Support;

use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Orders\Contracts\PastOrders;
use App\Modules\Promotions\Contracts\DiscountCalculator;
use App\Modules\Promotions\Contracts\DiscountDraft;
use App\Modules\Promotions\Contracts\DiscountResult;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponRedemption;

/**
 * The bound DiscountCalculator (PRM-02): gathers the facts a coupon needs and hands them to the pure CouponRules.
 * Queries: the coupon with its scopes (2), the products' categories only for a category-scoped coupon (Catalog),
 * whether the person ordered before only for a first-order coupon (Orders), their own uses only when the coupon has
 * a per-customer limit. Reads only; the use is taken at place-order by CouponRedemptions.
 */
class CouponDiscountCalculator implements DiscountCalculator
{
    public function __construct(
        private CouponRules $rules,
        private ProductCatalog $catalog,
        private PastOrders $pastOrders,
    ) {}

    public function apply(DiscountDraft $draft): DiscountResult
    {
        $code = $draft->couponCode === null ? '' : strtoupper(trim($draft->couponCode));
        if ($code === '') {
            return DiscountResult::none();
        }

        $coupon = Coupon::query()->with('scopes:id,coupon_id,scope_type,scope_id')->where('code', $code)->first();
        $terms = $coupon === null ? null : CouponTerms::fromModel($coupon);

        $categories = $terms !== null && $terms->categoryIds !== []
            ? $this->catalog->categoryIdsForProducts(array_map(fn (array $l) => (int) $l['product_id'], $draft->lines))
            : [];
        $lines = array_map(fn (array $l) => new CouponLine(
            variantId: (int) $l['variant_id'],
            productId: (int) $l['product_id'],
            lineTotal: $l['unit_price']->times((int) $l['quantity']),
            categoryIds: $categories[(int) $l['product_id']] ?? [],
        ), $draft->lines);

        $known = $draft->customerId !== null || ($draft->phone !== null && $draft->phone !== '');
        $orderedBefore = $terms !== null && $terms->firstOrderOnly && $known
            ? $this->pastOrders->hasOrdered($draft->customerId, $draft->phone)
            : null;
        $ownUses = $coupon !== null && $terms->usageLimitPerCustomer !== null && $known
            ? self::ownUses($coupon->id, $draft->customerId, $draft->phone)
            : null;

        return $this->rules->evaluate($terms, $lines, $draft->subtotal, now(), $orderedBefore, $ownUses);
    }

    /** Unreleased redemptions of the coupon by this customer or this phone. `$lock` = a locking read (latest committed rows). */
    public static function ownUses(int $couponId, ?int $customerId, ?string $phone, bool $lock = false): int
    {
        $query = CouponRedemption::query()->where('coupon_id', $couponId)->whereNull('released_at')
            ->where(function ($q) use ($customerId, $phone) {
                if ($customerId !== null) {
                    $q->orWhere('customer_id', $customerId);
                }
                if ($phone !== null && $phone !== '') {
                    $q->orWhere('phone', $phone);
                }
            });

        // A locking read sees rows other transactions committed after this one's snapshot (REPEATABLE READ).
        return $lock ? $query->lockForUpdate()->get(['id'])->count() : $query->count();
    }
}
