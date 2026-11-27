<?php

namespace App\Modules\Promotions\Contracts;

use App\Platform\Money\Money;

/**
 * `valid` false means the code cannot be used on this basket: `errorCode` is one of the stable COUPON_* codes
 * (API_CONTRACT §4: COUPON_INVALID, COUPON_NOT_STARTED, COUPON_EXPIRED, COUPON_USAGE_LIMIT, COUPON_CUSTOMER_LIMIT,
 * COUPON_FIRST_ORDER_ONLY, COUPON_NOT_APPLICABLE, COUPON_MIN_SPEND), `message` says why and `details` carries the
 * figures a client may show (e.g. `min_order_amount`). A draft without a code is valid with a zero discount.
 * `discount` never exceeds the subtotal of the eligible lines.
 *
 * `eligibleVariantIds` lists the lines the discount belongs to (a coupon scoped to products or categories);
 * null means every line. Checkout spreads the discount over those lines only.
 * `freeDelivery` is true when the code waives the delivery charge (a `free_delivery` coupon); Checkout applies it.
 * It is always false on a rejected result.
 */
final readonly class DiscountResult
{
    /**
     * @param  list<int>|null  $eligibleVariantIds
     * @param  array<string, mixed>  $details
     */
    public function __construct(
        public bool $valid,
        public Money $discount,
        public ?string $errorCode = null,
        public ?string $message = null,
        public bool $freeDelivery = false,
        public ?array $eligibleVariantIds = null,
        public array $details = [],
    ) {}

    public static function none(): self
    {
        return new self(true, Money::zero());
    }

    /** @param  array<string, mixed>  $details */
    public static function rejected(string $errorCode, string $message, array $details = []): self
    {
        return new self(false, Money::zero(), $errorCode, $message, details: $details);
    }
}
