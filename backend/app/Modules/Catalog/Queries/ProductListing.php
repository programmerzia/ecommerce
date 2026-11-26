<?php

namespace App\Modules\Catalog\Queries;

use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Support\ProductSearch;
use App\Platform\Money\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Public product list (CAT-05): filters, sorts, pagination and facets. Facets are aggregate
 * queries over the filtered set; no product is loaded to compute them.
 *
 * Visible = status active, not soft-deleted, at least one live active variant.
 * Query count is fixed: count + page + brand + category + variants + images, then 4 for facets.
 * Stock (`in_stock` filter and card flag) is an EXISTS subquery inside those queries (StockAvailability).
 *
 * Search (`q`, CAT-07): resolve() asks ProductSearch for the matching ids once; every query of the request
 * (page, count, facets) then restricts to them with `whereIn`, so search composes with every filter and
 * the statement count stays fixed (one more for the search itself, two when the LIKE fallback runs).
 */
final class ProductListing
{
    public const SORTS = ['popular', 'newest', 'price_asc', 'price_desc', 'rating', 'best_selling'];

    public const DEFAULT_SORT = 'popular';

    /** Facets other than their own dimension respect every filter; a facet ignores the filter it offers. */
    private const FACET_EXCEPT_BRAND = ['brand'];

    /** @param  array<string, mixed>  $filters  from ListProductsRequest::filters() */
    public static function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        $filters = self::resolve($filters);
        $query = self::filtered($filters)
            ->select(['products.id', 'products.brand_id', 'products.category_id', 'products.slug', 'products.name_en', 'products.name_bn',
                'products.is_featured', 'products.min_price', 'products.max_price', 'products.rating_avg', 'products.rating_count'])
            ->tap(fn (Builder $q) => StockAvailability::selectInStockFlag($q))   // card `in_stock`, inside the page query
            ->with([
                'brand:id,slug,name_en,name_bn',
                'category:id,slug,name_en,name_bn',
                'variants' => fn ($q) => $q->where('is_active', true)
                    ->select(['id', 'product_id', 'regular_price', 'selling_price', 'is_default', 'sort_order']),
                'images' => fn ($q) => $q->select(['id', 'product_id', 'path', 'alt_en', 'alt_bn', 'sort_order']),
            ]);

        // No explicit sort and a search term: best match first (the order ProductSearch returned the ids in).
        if (empty($filters['sort']) && ! empty($filters['_search_ids'])) {
            $query->orderByRaw('field(products.id, '.implode(',', $filters['_search_ids']).')');
        } else {
            self::applySort($query, $filters['sort'] ?? self::DEFAULT_SORT);
        }

        return $query->paginate($perPage);
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{brands: list<array<string, mixed>>, price: array<string, mixed>, attributes: list<array<string, mixed>>, categories: list<array<string, mixed>>}
     */
    public static function facets(array $filters): array
    {
        $filters = self::resolve($filters);

        return [
            'brands' => self::brandFacet($filters),
            'price' => self::priceFacet($filters),
            'attributes' => self::attributeFacet($filters),
            'categories' => self::categoryFacet($filters),
        ];
    }

    /**
     * Runs the search once and stores the ids in the filters (`_search_ids`). Call it once per request and pass
     * the result to paginate() and facets(); both call it themselves when you did not, so it is never required.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public static function resolve(array $filters): array
    {
        if (! array_key_exists('_search_ids', $filters)) {
            $filters['_search_ids'] = filled($filters['q'] ?? null) ? ProductSearch::ids($filters['q']) : null;
        }

        return $filters;
    }

    /**
     * The visible, filtered product query (no select, no order).
     *
     * @param  array<string, mixed>  $f
     * @param  list<string>  $except  filter groups to skip: brand, price, attr, category
     */
    private static function filtered(array $f, array $except = []): Builder
    {
        $q = Product::query()
            ->where('products.status', ProductStatus::Active)
            // min_price is the selling-price minimum over live ACTIVE variants (written by ProductWriter),
            // so NOT NULL means "has at least one active variant" and the index (status, min_price) serves it.
            ->whereNotNull('products.min_price');

        self::applySearch($q, self::resolve($f)['_search_ids']);

        if (! in_array('category', $except, true) && ! empty($f['category'])) {
            $category = Category::active()->where('slug', $f['category'])->first(['id', 'path']);
            $category ? $q->inCategoryTree($category) : $q->whereRaw('0 = 1');
        }

        if (! in_array('brand', $except, true) && ! empty($f['brand'])) {
            $q->whereIn('products.brand_id', fn ($s) => $s->select('id')->from('brands')
                ->whereIn('slug', $f['brand'])->where('is_active', true)->whereNull('deleted_at'));
        }

        if (! in_array('price', $except, true)) {
            // Range overlap on the stored selling-price range of the active variants.
            if (($f['min_price'] ?? null) !== null) {
                $q->where('products.max_price', '>=', Money::fromPoisha($f['min_price'])->toDecimal());
            }
            if (($f['max_price'] ?? null) !== null) {
                $q->where('products.min_price', '<=', Money::fromPoisha($f['max_price'])->toDecimal());
            }
        }

        if (! empty($f['featured'])) {
            $q->where('products.is_featured', true);
        }

        if (! empty($f['on_sale'])) {
            $q->whereExists(fn ($s) => $s->select(DB::raw(1))->from('product_variants as sv')
                ->whereColumn('sv.product_id', 'products.id')->where('sv.is_active', true)->whereNull('sv.deleted_at')
                ->whereColumn('sv.selling_price', '<', 'sv.regular_price'));
        }

        if (($f['rating'] ?? null) !== null) {
            $q->where('products.rating_avg', '>=', $f['rating']);
        }

        if (! empty($f['in_stock'])) {
            StockAvailability::applyInStockFilter($q);
        }

        if (! in_array('attr', $except, true)) {
            foreach ($f['attr'] ?? [] as $code => $values) {
                $q->whereExists(fn ($s) => $s->select(DB::raw(1))->from('product_variants as xv')
                    ->join('variant_attribute_values as xvav', 'xvav.variant_id', '=', 'xv.id')
                    ->join('attribute_values as xav', 'xav.id', '=', 'xvav.attribute_value_id')
                    ->join('attributes as xa', 'xa.id', '=', 'xav.attribute_id')
                    ->whereColumn('xv.product_id', 'products.id')->where('xv.is_active', true)->whereNull('xv.deleted_at')
                    ->where('xa.code', $code)->whereIn('xav.value_en', $values));
            }
        }

        return $q;
    }

    /** @param  list<int>|null  $ids  null: no search term */
    private static function applySearch(Builder $products, ?array $ids): void
    {
        if ($ids === null) {
            return;
        }

        $ids === [] ? $products->whereRaw('0 = 1') : $products->whereIn('products.id', $ids);
    }

    private static function applySort(Builder $q, string $sort): void
    {
        match ($sort) {
            'newest' => $q->orderByDesc('products.published_at'),
            'price_asc' => $q->orderBy('products.min_price')->orderBy('products.id'),   // same direction as the index: no filesort
            'price_desc' => $q->orderByDesc('products.min_price'),
            'rating' => $q->orderByDesc('products.rating_avg')->orderByDesc('products.rating_count'),
            'best_selling' => $q->orderByDesc('products.sold_count'),
            default => $q->orderByDesc('products.is_featured')->orderByDesc('products.sold_count'),   // popular
        };

        if ($sort !== 'price_asc') {
            $q->orderByDesc('products.id');   // stable tie-break, free with the all-descending index scans
        }
    }

    /** @return list<array<string, mixed>> */
    private static function brandFacet(array $f): array
    {
        // Count per brand_id first (uses the (brand_id, status) index), then attach the brand rows.
        $counts = self::filtered($f, self::FACET_EXCEPT_BRAND)->toBase()
            ->whereNotNull('products.brand_id')->groupBy('products.brand_id')
            ->select(['products.brand_id', DB::raw('count(*) as count')]);

        return DB::query()->fromSub($counts, 't')
            ->join('brands as b', 'b.id', '=', 't.brand_id')
            ->where('b.is_active', true)->whereNull('b.deleted_at')
            ->orderBy('b.name_en')
            ->get(['b.id', 'b.slug', 'b.name_en', 'b.name_bn', 't.count'])
            ->map(fn ($r) => ['id' => (int) $r->id, 'slug' => $r->slug, 'name_en' => $r->name_en, 'name_bn' => $r->name_bn, 'count' => (int) $r->count])
            ->all();
    }

    /** @return array{min: array<string, mixed>|null, max: array<string, mixed>|null} */
    private static function priceFacet(array $f): array
    {
        $row = self::filtered($f, ['price'])->toBase()
            ->selectRaw('min(products.min_price) as lo, max(products.max_price) as hi')->first();

        return [
            'min' => $row?->lo === null ? null : Money::fromDecimal((string) $row->lo)->jsonSerialize(),
            'max' => $row?->hi === null ? null : Money::fromDecimal((string) $row->hi)->jsonSerialize(),
        ];
    }

    /** @return list<array<string, mixed>> */
    private static function attributeFacet(array $f): array
    {
        // Count distinct products per attribute value first, then attach attribute and value rows.
        $counts = self::filtered($f, ['attr'])->toBase()
            ->join('product_variants as v', 'v.product_id', '=', 'products.id')
            ->join('variant_attribute_values as vav', 'vav.variant_id', '=', 'v.id')
            ->where('v.is_active', true)->whereNull('v.deleted_at')
            ->groupBy('vav.attribute_value_id')
            ->select(['vav.attribute_value_id', DB::raw('count(distinct products.id) as count')]);

        $rows = DB::query()->fromSub($counts, 't')
            ->join('attribute_values as av', 'av.id', '=', 't.attribute_value_id')
            ->join('attributes as a', 'a.id', '=', 'av.attribute_id')
            ->orderBy('a.id')->orderBy('av.sort_order')->orderBy('av.id')
            ->get(['a.id as attribute_id', 'a.code', 'a.name_en', 'a.name_bn', 'a.display_type',
                'av.id as value_id', 'av.value_en', 'av.value_bn', 'av.swatch_hex', 't.count']);

        return $rows->groupBy('attribute_id')->map(fn ($values) => [
            'code' => $values[0]->code,
            'name_en' => $values[0]->name_en,
            'name_bn' => $values[0]->name_bn,
            'display_type' => $values[0]->display_type,
            'values' => $values->map(fn ($r) => [
                'id' => (int) $r->value_id, 'value_en' => $r->value_en, 'value_bn' => $r->value_bn,
                'swatch_hex' => $r->swatch_hex, 'count' => (int) $r->count,
            ])->values()->all(),
        ])->values()->all();
    }

    /**
     * Child categories of the requested category (top level when none) with the number of
     * matching products in each subtree. Products in the category itself only are not a child.
     *
     * @return list<array<string, mixed>>
     */
    private static function categoryFacet(array $f): array
    {
        $parentId = null;
        if (! empty($f['category'])) {
            $parentId = Category::active()->where('slug', $f['category'])->value('id');
            if ($parentId === null) {
                return [];
            }
        }

        $children = DB::table('categories')
            ->where('is_active', true)->whereNull('deleted_at')
            ->when($parentId === null, fn ($q) => $q->whereNull('parent_id'), fn ($q) => $q->where('parent_id', $parentId))
            ->orderBy('sort_order')->orderBy('id')->limit(50)
            ->get(['id', 'slug', 'name_en', 'name_bn', 'path']);

        if ($children->isEmpty()) {
            return [];
        }

        // Every category inside each child's subtree (small table), so one aggregate can count each child.
        $subtree = DB::table('categories')->whereNull('deleted_at')
            ->where(fn ($w) => $children->each(fn ($c) => $w->orWhere('id', $c->id)->orWhere('path', 'like', $c->path.'/%')))
            ->get(['id', 'path']);

        // One pass over (matching product, category it is listed in): count(distinct) per child, so a
        // product listed twice inside one subtree counts once. The ids are integers from our own table.
        $selects = $children->map(function ($c, int $i) use ($subtree) {
            $ids = $subtree->filter(fn ($s) => $s->id === $c->id || str_starts_with($s->path, $c->path.'/'))->pluck('id')->map(fn ($id) => (int) $id)->implode(',');

            return "count(distinct case when pc.category_id in ({$ids}) then products.id end) as c{$i}";
        })->implode(', ');

        $counts = self::filtered($f)->toBase()
            ->join('product_categories as pc', 'pc.product_id', '=', 'products.id')
            ->selectRaw($selects)->first();

        return $children->map(fn ($c, int $i) => [
            'id' => (int) $c->id, 'slug' => $c->slug, 'name_en' => $c->name_en, 'name_bn' => $c->name_bn,
            'count' => (int) $counts->{"c{$i}"},
        ])->filter(fn ($row) => $row['count'] > 0)->values()->all();
    }
}
