<?php

namespace App\Modules\Catalog\Queries;

use Illuminate\Database\Eloquent\Builder;

/**
 * The single place where the public catalogue asks "is it in stock?".
 *
 * The inventory tables do not exist yet (INV-01), so every active variant counts as in stock and
 * quantities are unknown (null). When INV-01 lands, change only this class:
 *  - applyInStockFilter(): add `whereExists` over inventories (on_hand - reserved > 0);
 *  - forVariants(): read the available quantity per variant in one query.
 */
final class StockAvailability
{
    /** `?in_stock=1` on GET /products. INV-01 plug-in point: currently a no-op. */
    public static function applyInStockFilter(Builder $products): Builder
    {
        return $products;
    }

    /**
     * Availability per variant id. INV-01 plug-in point: one query for all ids, never one per variant.
     *
     * @param  iterable<int, array{id: int, is_active: bool}>  $variants
     * @return array<int, array{in_stock: bool, quantity: int|null}>
     */
    public static function forVariants(iterable $variants): array
    {
        $out = [];
        foreach ($variants as $variant) {
            $out[$variant['id']] = ['in_stock' => (bool) $variant['is_active'], 'quantity' => null];
        }

        return $out;
    }

    /** Product-level flag for cards. INV-01 plug-in point: currently true whenever the product has an active variant. */
    public static function productInStock(): bool
    {
        return true;
    }
}
