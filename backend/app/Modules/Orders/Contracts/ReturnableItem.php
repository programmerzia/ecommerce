<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;

/** One frozen order line as Returns needs it: what was bought, at what price, and how much has come back. */
final readonly class ReturnableItem
{
    public function __construct(
        public int $id,
        public int $productId,
        public int $variantId,
        public string $sku,
        public string $nameEn,
        public string $nameBn,
        public string $variantLabelEn,
        public string $variantLabelBn,
        public ?string $imagePath,
        public int $quantity,
        /** Units already received back through returns (`order_items.returned_quantity`). */
        public int $returnedQuantity,
        public Money $unitPrice,
        /** unit price x quantity. */
        public Money $lineTotal,
        /** The line's share of the order discount. */
        public Money $discountAmount,
        public Money $taxAmount,
    ) {}
}
