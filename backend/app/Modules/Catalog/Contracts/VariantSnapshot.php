<?php

namespace App\Modules\Catalog\Contracts;

use App\Platform\Money\Money;

/**
 * Everything Cart and Checkout need to know about one variant at one moment, as plain data.
 * Order items freeze these values (names, label, image, prices, cost); nothing here is a live model.
 */
final readonly class VariantSnapshot
{
    public function __construct(
        public int $variantId,
        public int $productId,
        public string $productSlug,
        public string $sku,
        public string $nameEn,
        public string $nameBn,
        /** "Red / XL"; empty string for a product without options. */
        public string $variantLabelEn,
        public string $variantLabelBn,
        /** Media path of the variant's image, else the product's primary image; null when it has none. */
        public ?string $imagePath,
        /** What the customer pays per unit (flash sale price when one applies, else the selling price). */
        public Money $unitPrice,
        public Money $regularPrice,
        public ?Money $purchaseCost,
        public ?int $weightGrams,
        public bool $codAllowed,
        public int $vendorId,
        public bool $sellable,
        public ?NotSellableReason $notSellableReason,
    ) {}
}
