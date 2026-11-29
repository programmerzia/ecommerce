<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Queries\AdminProductQuery;
use App\Platform\Support\Csv;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** CAT-10: one CSV row per variant (SKU), streamed with a UTF-8 BOM. Prices are taka with two decimals. */
class ExportProducts
{
    public const COLUMNS = ['sku', 'slug', 'name_en', 'name_bn', 'category_slug', 'brand_slug', 'regular_price', 'selling_price', 'purchase_cost', 'status'];

    /** @param  array<string, mixed>  $filters  validated by ListAdminProductsRequest */
    public function handle(array $filters): StreamedResponse
    {
        $rows = (function () use ($filters) {
            $query = AdminProductQuery::build($filters)->with(['variants:id,product_id,sku,regular_price,selling_price,purchase_cost', 'category:id,slug', 'brand:id,slug']);
            foreach ($query->lazyById(200, 'products.id', 'id') as $product) {
                /** @var Product $product */
                foreach ($product->variants as $v) {
                    yield [
                        $v->sku, $product->slug, $product->name_en, $product->name_bn, $product->category?->slug, $product->brand?->slug,
                        $v->regular_price->toDecimal(), $v->selling_price->toDecimal(), $v->purchase_cost?->toDecimal(), $product->status->value,
                    ];
                }
            }
        })();

        return Csv::download('products-'.now()->format('Ymd-His').'.csv', self::COLUMNS, $rows);
    }
}
