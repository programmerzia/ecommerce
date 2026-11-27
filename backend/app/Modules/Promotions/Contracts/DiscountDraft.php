<?php

namespace App\Modules\Promotions\Contracts;

use App\Platform\Money\Money;

/** The basket a coupon is judged against. Plain data: Promotions never reads Cart or Catalog tables. */
final readonly class DiscountDraft
{
    /**
     * @param  list<array{variant_id: int, product_id: int, quantity: int, unit_price: Money}>  $lines  priced, in-stock lines only
     */
    public function __construct(
        public ?string $couponCode,
        public array $lines,
        public Money $subtotal,
        public ?int $customerId = null,
        /**
         * Normalised `8801XXXXXXXXX` of the person ordering, when known (place-order always; a signed-in customer
         * at calculate). The per-customer limit and first-order-only count by it as well as by `customerId`, so a
         * guest cannot get round them. Null in the cart of a guest: those two rules are then judged at place-order.
         */
        public ?string $phone = null,
    ) {}
}
