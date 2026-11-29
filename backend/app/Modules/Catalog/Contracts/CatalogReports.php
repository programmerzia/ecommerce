<?php

namespace App\Modules\Catalog\Contracts;

use DateTimeInterface;

/** PUBLIC CONTRACT of the Catalog module for reports (Reporting, RPT-02, RPT-03). Read only. */
interface CatalogReports
{
    /**
     * The live (not deleted) variants among `$variantIds`, keyed by id. Row: `product_id`, `sku`, `name_en`, `name_bn`
     * (the product's), `selling_price` and `purchase_cost` (decimal strings, cost null = not recorded), `is_active`, `product_status`.
     *
     * @param  list<int>  $variantIds
     * @return array<int, array<string, mixed>>
     */
    public function variants(array $variantIds): array;

    /**
     * Ids of the live products in a category (its sub-categories included) and/or a brand; null filters are ignored.
     *
     * @return list<int>
     */
    public function productIds(?int $categoryId, ?int $brandId): array;

    /**
     * Primary category and brand of products, keyed by product id. Row: `category_id`, `category_name_en`, `category_name_bn`,
     * `brand_id` (null), `brand_name_en`, `brand_name_bn`. Products that no longer exist are absent.
     *
     * @param  list<int>  $productIds
     * @return array<int, array<string, mixed>>
     */
    public function dimensions(array $productIds): array;

    /**
     * Active products published before `$before` that are not in `$soldProductIds`, newest first (the "no sales" list).
     * Row: `id`, `name_en`, `name_bn`, `category_id`, `brand_id`.
     *
     * @param  list<int>  $soldProductIds
     * @return list<array<string, mixed>>
     */
    public function unsoldProducts(array $soldProductIds, DateTimeInterface $before, ?int $categoryId, ?int $brandId, int $limit): array;
}
