<?php

namespace App\Modules\Promotions\Support;

use App\Platform\Money\Money;

/** One basket line as the rules see it. `categoryIds` = the product's categories and all their ancestors. */
final readonly class CouponLine
{
    /** @param  list<int>  $categoryIds */
    public function __construct(
        public int $variantId,
        public int $productId,
        public Money $lineTotal,
        public array $categoryIds = [],
    ) {}
}
