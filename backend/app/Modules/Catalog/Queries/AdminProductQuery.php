<?php

namespace App\Modules\Catalog\Queries;

use App\Modules\Catalog\Http\Requests\ListAdminProductsRequest;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Contracts\StockAlerts;
use App\Platform\Http\Sorting;
use App\Platform\Money\Money;
use Illuminate\Database\Eloquent\Builder;

/** The filtered, sorted product query behind the admin list and the CSV export. */
final class AdminProductQuery
{
    /**
     * @param  array<string, mixed>  $f  validated by ListAdminProductsRequest
     * @return Builder<Product>
     */
    public static function build(array $f): Builder
    {
        $like = isset($f['q']) ? '%'.addcslashes($f['q'], '\\%_').'%' : null;

        $query = Product::query()
            ->when($like, fn (Builder $query) => $query->where(fn ($w) => $w
                ->where('name_en', 'like', $like)
                ->orWhere('name_bn', 'like', $like)
                ->orWhere('slug', 'like', $like)
                ->orWhereHas('variants', fn ($v) => $v->where('sku', 'like', $like))))
            ->when($f['status'] ?? null, fn (Builder $query, $status) => $query->where('status', $status))
            ->when($f['category_id'] ?? null, fn (Builder $query, $id) => $query->inCategoryTree(Category::withTrashed()->findOrFail($id)))
            ->when($f['brand_id'] ?? null, fn (Builder $query, $id) => $query->where('brand_id', $id))
            ->when(array_key_exists('featured', $f), fn (Builder $query) => $query->where('is_featured', (bool) $f['featured']))
            ->when(isset($f['min_price']), fn (Builder $query) => $query->where('max_price', '>=', Money::fromPoisha((int) $f['min_price'])->toDecimal()))
            ->when(isset($f['max_price']), fn (Builder $query) => $query->where('min_price', '<=', Money::fromPoisha((int) $f['max_price'])->toDecimal()))
            ->when($f['stock'] ?? null, fn (Builder $query, string $state) => $query->whereIn('products.id', ProductVariant::query()
                ->whereIn('id', app(StockAlerts::class)->variantIdsInState($state))->select('product_id')));

        Sorting::apply($query, $f['sort'] ?? null, ListAdminProductsRequest::SORTS, '-id', 'products.id');

        return $query;
    }
}
