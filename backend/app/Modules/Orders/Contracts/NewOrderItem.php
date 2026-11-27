<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;

final readonly class NewOrderItem
{
    public function __construct(
        public int $productId,
        public int $variantId,
        public int $vendorId,
        public string $sku,
        public string $nameEn,
        public string $nameBn,
        public string $variantLabelEn,
        public string $variantLabelBn,
        /** Catalog's media path; Orders copies the file to its own path. */
        public ?string $sourceImagePath,
        public int $quantity,
        public Money $unitPrice,
        /** null = not recorded in Catalog. */
        public ?Money $purchaseCost,
        /** This line's share of the order discount. */
        public Money $discountAmount,
        public Money $taxAmount,
        /** unit price x quantity, before discount and tax. */
        public Money $lineTotal,
    ) {}
}
