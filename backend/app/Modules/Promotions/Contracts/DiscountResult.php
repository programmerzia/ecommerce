<?php

namespace App\Modules\Promotions\Contracts;

use App\Platform\Money\Money;

/**
 * `valid` false means the code cannot be used on this basket: `errorCode` is one of the stable
 * COUPON_* codes (COUPON_INVALID, COUPON_EXPIRED, COUPON_MIN_SPEND, COUPON_USAGE_LIMIT) and `message`
 * says why. A draft without a code is valid with a zero discount. `discount` never exceeds the subtotal.
 * `freeDelivery` is true when the code waives the delivery charge (a `free_delivery` coupon); Checkout
 * applies it. It is always false on a rejected result.
 */
final readonly class DiscountResult
{
    public function __construct(
        public bool $valid,
        public Money $discount,
        public ?string $errorCode = null,
        public ?string $message = null,
        public bool $freeDelivery = false,
    ) {}

    public static function none(): self
    {
        return new self(true, Money::zero());
    }

    public static function rejected(string $errorCode, string $message): self
    {
        return new self(false, Money::zero(), $errorCode, $message);
    }
}
