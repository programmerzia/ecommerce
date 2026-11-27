<?php

namespace App\Modules\Promotions\Support;

use App\Modules\Promotions\Enums\CouponType;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponScope;
use App\Platform\Money\Money;
use Carbon\CarbonInterface;

/** A coupon as the rules see it: plain values, no model, so CouponRules is pure. */
final readonly class CouponTerms
{
    /**
     * @param  list<int>  $productIds  scope rows of type product
     * @param  list<int>  $categoryIds  scope rows of type category
     */
    public function __construct(
        public string $code,
        public CouponType $type,
        public bool $isActive,
        public ?Money $value = null,
        public ?int $valueBps = null,
        public ?Money $maxDiscount = null,
        public ?Money $minOrderAmount = null,
        public ?int $usageLimit = null,
        public int $usedCount = 0,
        public ?int $usageLimitPerCustomer = null,
        public bool $firstOrderOnly = false,
        public ?CarbonInterface $startsAt = null,
        public ?CarbonInterface $endsAt = null,
        public array $productIds = [],
        public array $categoryIds = [],
    ) {}

    /** Needs `scopes` loaded. */
    public static function fromModel(Coupon $c): self
    {
        $ids = fn (string $type) => $c->scopes->where('scope_type', $type)->pluck('scope_id')->map(fn ($id) => (int) $id)->values()->all();

        return new self(
            code: $c->code,
            type: $c->type,
            isActive: $c->is_active,
            value: $c->value,
            valueBps: $c->value_bps,
            maxDiscount: $c->max_discount_amount,
            minOrderAmount: $c->min_order_amount,
            usageLimit: $c->usage_limit,
            usedCount: $c->used_count,
            usageLimitPerCustomer: $c->usage_limit_per_customer,
            firstOrderOnly: $c->first_order_only,
            startsAt: $c->starts_at,
            endsAt: $c->ends_at,
            productIds: $ids(CouponScope::PRODUCT),
            categoryIds: $ids(CouponScope::CATEGORY),
        );
    }

    public function isScoped(): bool
    {
        return $this->productIds !== [] || $this->categoryIds !== [];
    }
}
