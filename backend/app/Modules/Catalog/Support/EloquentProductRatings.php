<?php

namespace App\Modules\Catalog\Support;

use App\Modules\Catalog\Contracts\ProductRatings;
use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Models\Product;

class EloquentProductRatings implements ProductRatings
{
    public function activeProductIdBySlug(string $slug): ?int
    {
        $id = Product::query()->where('slug', $slug)->where('status', ProductStatus::Active)->value('id');

        return $id === null ? null : (int) $id;
    }

    public function summaries(array $productIds): array
    {
        if ($productIds === []) {
            return [];
        }

        $out = [];
        foreach (Product::query()->withTrashed()->whereIn('id', $productIds)->get(['id', 'slug', 'name_en', 'name_bn']) as $p) {
            $out[$p->id] = ['slug' => $p->slug, 'name_en' => $p->name_en, 'name_bn' => $p->name_bn];
        }

        return $out;
    }

    public function updateRating(int $productId, string $average, int $count): void
    {
        // Straight to the table: the rating is not a mass-assignable column and the search index does not use it.
        Product::query()->withTrashed()->whereKey($productId)->toBase()->update(['rating_avg' => $average, 'rating_count' => $count]);
    }
}
