<?php

namespace App\Modules\Catalog\Queries;

use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Support\ProductSearch;
use App\Platform\Media\Media;

/** Search-box suggestions (CAT-07): a few products and categories, three queries at most. */
final class ProductSuggest
{
    public const PRODUCTS = 8;

    public const CATEGORIES = 4;

    /** @return array{products: list<array<string, mixed>>, categories: list<array<string, mixed>>} */
    public static function for(string $term): array
    {
        $ids = ProductSearch::ids($term, self::PRODUCTS);

        $products = $ids === [] ? collect() : Product::query()
            ->whereIn('id', $ids)
            ->select(['id', 'slug', 'name_en', 'name_bn', 'min_price', 'max_price'])
            ->with(['images' => fn ($q) => $q->select(['id', 'product_id', 'path', 'sort_order'])])
            ->get()
            ->sortBy(fn (Product $p) => array_search($p->id, $ids, true));

        $like = '%'.addcslashes($term, '\\%_').'%';
        $categories = Category::active()
            ->where(fn ($w) => $w->where('name_en', 'like', $like)->orWhere('name_bn', 'like', $like))
            ->orderBy('depth')->orderBy('sort_order')->limit(self::CATEGORIES)
            ->get(['id', 'slug', 'name_en', 'name_bn']);

        return [
            'products' => $products->map(fn (Product $p) => [
                'id' => $p->id,
                'slug' => $p->slug,
                'name_en' => $p->name_en,
                'name_bn' => $p->name_bn,
                'thumbnail_url' => Media::thumbnailUrl($p->images->first()?->path),
                'selling_price' => $p->min_price,
                'max_price' => $p->max_price,
            ])->values()->all(),
            'categories' => $categories->map(fn (Category $c) => $c->only(['id', 'slug', 'name_en', 'name_bn']))->all(),
        ];
    }
}
