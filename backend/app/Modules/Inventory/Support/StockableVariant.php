<?php

namespace App\Modules\Inventory\Support;

use App\Modules\Catalog\Contracts\NotSellableReason;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Platform\Http\ApiException;

/**
 * Stock may be received or corrected for any variant that still exists and whose product is not deleted:
 * draft, archived and inactive items are stocked before they go on sale. Product data is read only
 * through Catalog's contract.
 */
class StockableVariant
{
    public function __construct(private ProductCatalog $catalog) {}

    /** @throws ApiException NOT_FOUND (404) for an unknown or removed variant, VARIANT_NOT_STOCKABLE (409) for a deleted product */
    public function assert(int $variantId): void
    {
        $snapshot = $this->catalog->variantsForSale([$variantId])[$variantId] ?? null;

        if ($snapshot === null) {
            throw new ApiException('NOT_FOUND', __('Variant not found.'), 404);
        }
        if ($snapshot->notSellableReason === NotSellableReason::ProductDeleted) {
            throw new ApiException('VARIANT_NOT_STOCKABLE', __('The product of this variant is deleted, so its stock cannot be changed.'), 409);
        }
    }
}
