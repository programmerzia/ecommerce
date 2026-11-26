<?php

namespace App\Modules\Catalog\Queries;

use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Models\Product;
use Illuminate\Support\Collection;

/** Visible products by id, loaded for PublicProductCardResource (same relations as the product list). Six queries. */
final class ProductCards
{
    /**
     * @param  list<int>  $ids
     * @return Collection<int, Product>
     */
    public static function forIds(array $ids): Collection
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));
        if ($ids === []) {
            return new Collection;
        }

        return Product::query()
            ->whereIn('products.id', $ids)
            ->where('products.status', ProductStatus::Active)
            ->whereNotNull('products.min_price')
            ->select(['products.id', 'products.brand_id', 'products.category_id', 'products.slug', 'products.name_en', 'products.name_bn',
                'products.is_featured', 'products.min_price', 'products.max_price', 'products.rating_avg', 'products.rating_count'])
            ->tap(fn ($q) => StockAvailability::selectInStockFlag($q))
            ->with([
                'brand:id,slug,name_en,name_bn',
                'category:id,slug,name_en,name_bn',
                'variants' => fn ($q) => $q->where('is_active', true)
                    ->select(['id', 'product_id', 'regular_price', 'selling_price', 'is_default', 'sort_order']),
                'images' => fn ($q) => $q->select(['id', 'product_id', 'path', 'alt_en', 'alt_bn', 'sort_order']),
            ])
            ->get();
    }
}
