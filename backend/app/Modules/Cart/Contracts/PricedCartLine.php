<?php

namespace App\Modules\Cart\Contracts;

use App\Modules\Catalog\Contracts\VariantSnapshot;
use App\Platform\Money\Money;

/** One line of a priced cart. `quantity` is what can be bought now (0 when out of stock); `requestedQuantity` is what the cart holds. */
final readonly class PricedCartLine
{
    public function __construct(
        public int $itemId,
        public VariantSnapshot $variant,
        public int $quantity,
        public int $requestedQuantity,
        /** The most the customer may put on this line now: min(available stock, per-line limit). */
        public int $maxQuantity,
        public Money $unitPrice,
        public Money $lineTotal,
        /** The price when the line was added, set only when it differs from the live `unitPrice`. */
        public ?Money $previousUnitPrice,
        public bool $priceChanged,
        public bool $quantityAdjusted,
        public bool $inStock,
    ) {}
}
