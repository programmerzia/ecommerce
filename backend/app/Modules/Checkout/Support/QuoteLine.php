<?php

namespace App\Modules\Checkout\Support;

use App\Modules\Catalog\Contracts\VariantSnapshot;
use App\Platform\Money\Money;

final readonly class QuoteLine
{
    public function __construct(
        public VariantSnapshot $variant,
        public int $quantity,
        public Money $unitPrice,
        /** unit price x quantity, before discount and tax. */
        public Money $lineTotal,
        /** This line's share of the basket discount. */
        public Money $discountAmount,
        public Money $taxAmount,
    ) {}
}
