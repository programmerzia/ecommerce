<?php

namespace App\Modules\Catalog\Support;

use App\Modules\Catalog\Models\Product;
use Illuminate\Support\Facades\DB;

/**
 * Builds and stores `products.search_text` (CAT-07): both-language names, brand, categories and the
 * SKUs of live variants, as one space-separated string. Three reads and one write per product, for any
 * batch size of reads. Called from the product write path (ProductWriter) and, after a brand or
 * category rename, from RefreshProductSearchText.
 */
class ProductSearchText
{
    /** @param  list<int>  $productIds */
    public static function refresh(array $productIds): void
    {
        $productIds = array_values(array_unique(array_map('intval', $productIds)));
        if ($productIds === []) {
            return;
        }

        $products = DB::table('products as p')
            ->leftJoin('brands as b', 'b.id', '=', 'p.brand_id')
            ->whereIn('p.id', $productIds)
            ->get(['p.id', 'p.name_en', 'p.name_bn', 'b.name_en as brand_en', 'b.name_bn as brand_bn']);

        $categories = DB::table('product_categories as pc')
            ->join('categories as c', 'c.id', '=', 'pc.category_id')
            ->whereIn('pc.product_id', $productIds)
            ->get(['pc.product_id', 'c.name_en', 'c.name_bn'])
            ->groupBy('product_id');

        $skus = DB::table('product_variants')
            ->whereIn('product_id', $productIds)->whereNull('deleted_at')
            ->get(['product_id', 'sku'])
            ->groupBy('product_id');

        foreach ($products as $p) {
            $parts = [$p->name_en, $p->name_bn, $p->brand_en, $p->brand_bn];
            foreach ($categories->get($p->id, []) as $c) {
                array_push($parts, $c->name_en, $c->name_bn);
            }
            foreach ($skus->get($p->id, []) as $v) {
                $parts[] = $v->sku;
            }

            $text = implode(' ', array_unique(array_filter(array_map('trim', $parts), fn ($s) => $s !== '')));

            DB::table('products')->where('id', $p->id)->update(['search_text' => $text]);
        }

        // Real search engines (Meilisearch, Typesense) hold their own copy: push it, or drop products that
        // are no longer public. With the database engine both calls do nothing.
        $models = Product::query()->whereIn('id', $productIds)->get();
        $models->filter->shouldBeSearchable()->searchable();
        $models->reject->shouldBeSearchable()->unsearchable();
    }
}
