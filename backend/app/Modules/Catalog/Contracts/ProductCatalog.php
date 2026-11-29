<?php

namespace App\Modules\Catalog\Contracts;

use Illuminate\Database\Query\Builder;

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

    /**
     * A query selecting `id` of every live (not removed) variant, for callers that filter in SQL without
     * naming Catalog tables (`whereIn('variant_id', $subquery)`), e.g. the admin stock list. Variants of
     * a deleted product are included (they are still real rows with stock history). With `$text`, only
     * variants whose SKU, or whose product's English or Bangla name, contains it (LIKE, wildcards escaped).
     */
    public function liveVariantIdsQuery(?string $text = null): Builder;

    /**
     * The public storefront cards (the exact JSON `GET /products` returns per product) of the visible
     * products among `$productIds`, keyed by product id. A product that is not active, is deleted, or has
     * no active variant is absent. A fixed number of queries however many ids are passed.
     *
     * @param  list<int>  $productIds
     * @return array<int, array<string, mixed>>
     */
    public function publicCards(array $productIds): array;

    /**
     * For coupon scopes (Promotions): every category each product is listed in, plus all their ancestors, keyed by
     * product id, so "scoped to a category" also matches products in its descendants. Products are included
     * whether or not they are on sale; an unknown id is absent. Two queries however many ids are passed.
     *
     * @param  list<int>  $productIds
     * @return array<int, list<int>>
     */
    public function categoryIdsForProducts(array $productIds): array;

    /**
     * The ids among `$productIds` that are real, not deleted products (any status). One query.
     *
     * @param  list<int>  $productIds
     * @return list<int>
     */
    public function existingProductIds(array $productIds): array;

    /**
     * The ids among `$categoryIds` that are real, not deleted categories (active or not). One query.
     *
     * @param  list<int>  $categoryIds
     * @return list<int>
     */
    public function existingCategoryIds(array $categoryIds): array;

    /**
     * Live (not removed) variant ids by exact SKU, for CSV imports: SKUs that match nothing are absent. One query.
     *
     * @param  list<string>  $skus
     * @return array<string, int> sku => variant id
     */
    public function variantIdsBySku(array $skus): array;
}
