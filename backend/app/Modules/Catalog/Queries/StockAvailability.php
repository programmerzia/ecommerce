<?php

namespace App\Modules\Catalog\Queries;

use App\Modules\Inventory\Contracts\StockLedger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;

/**
 * The single place where the public catalogue asks "is it in stock?". It asks Inventory through its
 * public contract (StockLedger) only, so Catalog never touches the inventory tables' names.
 *
 * A product is in stock when at least one of its live, active variants has available stock
 * (on_hand - reserved > 0). The list adds no query for it: the filter and the card flag are the same
 * EXISTS subquery inside the page query. The detail page adds one query for all its variants.
 */
final class StockAvailability
{
    /** `?in_stock=1` on GET /products. */
    public static function applyInStockFilter(Builder $products): Builder
    {
        return $products->whereExists(self::inStockVariant());
    }

    /** Adds the `in_stock` column (1/0) to the product list query, read by productInStock(). */
    public static function selectInStockFlag(Builder $products): Builder
    {
        $exists = self::inStockVariant()(DB::query());

        return $products->selectRaw('exists('.$exists->toSql().') as in_stock', $exists->getBindings());
    }

    /**
     * Availability per variant, one query for all of them. An inactive variant cannot be bought, so it
     * is out of stock whatever its counters say.
     *
     * @param  iterable<int, array{id: int, is_active: bool}>  $variants
     * @return array<int, array{in_stock: bool, quantity: int}>
     */
    public static function forVariants(iterable $variants): array
    {
        $variants = collect($variants);
        $available = app(StockLedger::class)->available($variants->pluck('id')->all());

        $out = [];
        foreach ($variants as $variant) {
            $quantity = $variant['is_active'] ? ($available[$variant['id']] ?? 0) : 0;
            $out[$variant['id']] = ['in_stock' => $quantity > 0, 'quantity' => $quantity];
        }

        return $out;
    }

    /** Product-level flag for cards; the product must come from a query that called selectInStockFlag(). */
    public static function productInStock(object $product): bool
    {
        return (bool) $product->in_stock;
    }

    /** EXISTS body: a live, active variant of `products.id` whose stock is available. */
    private static function inStockVariant(): \Closure
    {
        return fn (QueryBuilder $q) => $q->select(DB::raw(1))->from('product_variants as stock_v')
            ->whereColumn('stock_v.product_id', 'products.id')
            ->where('stock_v.is_active', true)->whereNull('stock_v.deleted_at')
            ->whereIn('stock_v.id', app(StockLedger::class)->inStockVariantIds());
    }
}
