<?php

namespace App\Modules\Checkout\Support;

use App\Modules\Catalog\Contracts\VariantSnapshot;

/** One line to quote: the live Catalog snapshot and the quantity that can be bought now. */
final readonly class QuoteLineInput
{
    public function __construct(public VariantSnapshot $variant, public int $quantity) {}
}
