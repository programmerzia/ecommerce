<?php

namespace App\Modules\Cart\Contracts;

use App\Platform\Money\Money;

/**
 * A cart priced from live Catalog data and live stock at this moment. Delivery and tax are not here:
 * Checkout adds them. `lines` holds every line still in the cart (out-of-stock ones with quantity 0);
 * only lines with quantity > 0 count towards `subtotal` and `itemCount`.
 */
final readonly class PricedCart
{
    /**
     * @param  list<PricedCartLine>  $lines
     * @param  list<array{code: string, variant_id: int, name_en: ?string, name_bn: ?string, reason: string}>  $notices  lines removed while pricing
     */
    public function __construct(
        public array $lines,
        public Money $subtotal,
        public Money $discount,
        public Money $total,
        public int $itemCount,
        public ?string $couponCode,
        public bool $couponValid,
        public ?string $couponMessage,
        /** COUPON_* code when the stored coupon no longer applies (`couponValid` false). */
        public ?string $couponErrorCode = null,
        public array $notices = [],
        /** @var array<string, mixed> figures behind a rejected coupon (e.g. `min_order_amount`), from Promotions */
        public array $couponDetails = [],
        /** The applied coupon waives delivery (a `free_delivery` coupon). Checkout applies it; the cart only says so. */
        public bool $couponFreeDelivery = false,
    ) {}

    public static function empty(): self
    {
        return new self([], Money::zero(), Money::zero(), Money::zero(), 0, null, true, null, null);
    }

    /** @return list<PricedCartLine> lines that can be bought (quantity > 0) */
    public function buyableLines(): array
    {
        return array_values(array_filter($this->lines, fn (PricedCartLine $line) => $line->quantity > 0));
    }
}
