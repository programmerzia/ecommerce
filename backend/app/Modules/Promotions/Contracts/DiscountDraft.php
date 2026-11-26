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
    ) {}
}
