<?php

namespace App\Modules\Catalog\Queries;

use App\Modules\Catalog\Contracts\CatalogReports;
use App\Modules\Catalog\Enums\ProductStatus;
use DateTimeInterface;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** RPT-02, RPT-03: catalog look-ups for the reports. */
class CatalogReportQueries implements CatalogReports
{
    public function variants(array $variantIds): array
    {
        if ($variantIds === []) {
            return [];
        }

        $out = [];
        $rows = DB::table('product_variants')->join('products', 'products.id', '=', 'product_variants.product_id')
            ->whereIn('product_variants.id', $variantIds)->whereNull('product_variants.deleted_at')->whereNull('products.deleted_at')
            ->get(['product_variants.id', 'product_id', 'sku', 'name_en', 'name_bn', 'selling_price', 'purchase_cost', 'is_active', 'status']);
        foreach ($rows as $r) {
            $out[(int) $r->id] = [
                'product_id' => (int) $r->product_id, 'sku' => $r->sku, 'name_en' => $r->name_en, 'name_bn' => $r->name_bn,
                'selling_price' => (string) $r->selling_price, 'purchase_cost' => $r->purchase_cost === null ? null : (string) $r->purchase_cost,
                'is_active' => (bool) $r->is_active, 'product_status' => $r->status,
            ];
        }

        return $out;
    }

    public function productIds(?int $categoryId, ?int $brandId): array
    {
        return $this->filtered(DB::table('products')->whereNull('products.deleted_at'), $categoryId, $brandId)
            ->pluck('products.id')->map(fn ($id) => (int) $id)->all();
    }

    public function dimensions(array $productIds): array
    {
        if ($productIds === []) {
            return [];
        }

        $out = [];
        $rows = DB::table('products')->join('categories', 'categories.id', '=', 'products.category_id')
            ->leftJoin('brands', 'brands.id', '=', 'products.brand_id')->whereIn('products.id', $productIds)
            ->get(['products.id', 'products.category_id', 'categories.name_en as category_name_en', 'categories.name_bn as category_name_bn',
                'products.brand_id', 'brands.name_en as brand_name_en', 'brands.name_bn as brand_name_bn']);
        foreach ($rows as $r) {
            $out[(int) $r->id] = [
                'category_id' => (int) $r->category_id, 'category_name_en' => $r->category_name_en, 'category_name_bn' => $r->category_name_bn,
                'brand_id' => $r->brand_id === null ? null : (int) $r->brand_id, 'brand_name_en' => $r->brand_name_en, 'brand_name_bn' => $r->brand_name_bn,
            ];
        }

        return $out;
    }

    public function unsoldProducts(array $soldProductIds, DateTimeInterface $before, ?int $categoryId, ?int $brandId, int $limit): array
    {
        return $this->filtered(DB::table('products')->whereNull('products.deleted_at'), $categoryId, $brandId)
            ->where('products.status', ProductStatus::Active->value)->where('products.published_at', '<', $before)
            ->when($soldProductIds !== [], fn (Builder $q) => $q->whereNotIn('products.id', $soldProductIds))
            ->orderByDesc('products.published_at')->orderByDesc('products.id')->limit($limit)
            ->get(['products.id', 'products.name_en', 'products.name_bn', 'products.category_id', 'products.brand_id'])
            ->map(fn ($r) => [
                'id' => (int) $r->id, 'name_en' => $r->name_en, 'name_bn' => $r->name_bn,
                'category_id' => (int) $r->category_id, 'brand_id' => $r->brand_id === null ? null : (int) $r->brand_id,
            ])->all();
    }

    private function filtered(Builder $query, ?int $categoryId, ?int $brandId): Builder
    {
        if ($categoryId !== null) {
            $path = DB::table('categories')->where('id', $categoryId)->value('path');
            $subtree = DB::table('categories')->select('id')
                ->where(fn ($w) => $w->where('id', $categoryId)->when($path !== null && $path !== '', fn ($q) => $q->orWhere('path', 'like', $path.'/%')));
            $query->whereIn('products.id', DB::table('product_categories')->select('product_id')->whereIn('category_id', $subtree));
        }

        return $query->when($brandId !== null, fn (Builder $q) => $q->where('products.brand_id', $brandId));
    }
}
