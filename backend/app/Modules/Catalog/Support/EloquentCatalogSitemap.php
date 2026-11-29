<?php

namespace App\Modules\Catalog\Support;

use App\Modules\Catalog\Contracts\CatalogSitemap;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;

class EloquentCatalogSitemap implements CatalogSitemap
{
    public function entries(): array
    {
        $rows = fn ($query) => $query->orderBy('id')->get(['slug', 'updated_at'])
            ->map(fn ($m) => ['slug' => $m->slug, 'updated_at' => $m->updated_at->toIso8601String()])->values()->all();

        return [
            'products' => $rows(Product::query()->active()),
            'categories' => $rows(Category::query()->where('is_active', true)),
            'brands' => $rows(Brand::query()->active()),
        ];
    }
}
