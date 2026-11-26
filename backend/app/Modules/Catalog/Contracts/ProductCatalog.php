<?php

namespace App\Modules\Catalog\Contracts;

/**
 * PUBLIC CONTRACT of the Catalog module for buying. Cart and Checkout read variants only through this.
 */
interface ProductCatalog
{
    /**
     * Snapshots of the variants, keyed by variant id. A variant that does not exist or has been
     * removed (soft-deleted) is absent from the result. A variant that exists but cannot be bought
     * (draft or archived or deleted product, inactive variant) is present with `sellable = false`
     * and a reason. Uses a fixed number of queries however many ids are passed.
     *
     * @param  list<int>  $variantIds
     * @return array<int, VariantSnapshot>
     */
    public function variantsForSale(array $variantIds): array;

    /**
     * Ids of the live (not removed) variants above `$afterId`, ascending, at most `$limit`: keyset
     * pages over every variant, e.g. for Inventory's `inventory:backfill-counters`. One query.
     *
     * @return list<int>
     */
    public function liveVariantIds(int $afterId, int $limit): array;
}
