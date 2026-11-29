<?php

namespace App\Modules\Catalog\Queries;

use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Http\Resources\ProductImageResource;
use App\Modules\Catalog\Models\AttributeValue;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\ModelNotFoundException;

/**
 * Public product page (CAT-06). Fixed 8 queries: product, brand, category, variants,
 * variant values, attributes, images, breadcrumb. Variants are loaded column by column so
 * purchase_cost never reaches memory, let alone JSON. Not cached (the page is cached by Next.js/CDN).
 */
final class ProductDetail
{
    /**
     * @return array<string, mixed>
     *
     * @throws ModelNotFoundException draft, archived, soft-deleted, unknown
     */
    public static function find(string $slug): array
    {
        $product = Product::query()
            ->where('slug', $slug)->where('status', ProductStatus::Active)
            ->with([
                'brand:id,slug,name_en,name_bn',
                'category:id,slug,name_en,name_bn,path',
                'variants' => fn ($q) => $q->select(['id', 'product_id', 'sku', 'regular_price', 'selling_price', 'is_default', 'is_active', 'sort_order']),
                'variants.attributeValues:id,attribute_id,value_en,value_bn,swatch_hex,sort_order',
                'variants.attributeValues.attribute:id,code,name_en,name_bn,display_type',
                'images',
            ])
            ->firstOrFail();

        // A product with no active variant cannot be bought: hidden like the list hides it.
        abort_if($product->variants->where('is_active', true)->isEmpty(), 404);

        $availability = StockAvailability::forVariants($product->variants->map(fn ($v) => ['id' => $v->id, 'is_active' => $v->is_active]));

        return [
            'id' => $product->id,
            'slug' => $product->slug,
            'name_en' => $product->name_en,
            'name_bn' => $product->name_bn,
            'short_description_en' => $product->short_description_en,
            'short_description_bn' => $product->short_description_bn,
            'description_en' => $product->description_en,
            'description_bn' => $product->description_bn,
            'is_featured' => $product->is_featured,
            'cod_allowed' => $product->cod_allowed,
            'weight_grams' => $product->weight_grams,
            'min_price' => $product->min_price,
            'max_price' => $product->max_price,
            'rating' => ['average' => (float) $product->rating_avg, 'count' => $product->rating_count],
            'published_at' => $product->published_at?->toIso8601String(),
            'meta_title' => $product->meta_title_en,   // kept for the storefront built before the Bangla fields
            'meta_description' => $product->meta_description_en,
            'meta_title_en' => $product->meta_title_en,
            'meta_title_bn' => $product->meta_title_bn,
            'meta_description_en' => $product->meta_description_en,
            'meta_description_bn' => $product->meta_description_bn,
            'brand' => $product->brand?->only(['id', 'slug', 'name_en', 'name_bn']),
            'category' => $product->category->only(['id', 'slug', 'name_en', 'name_bn']),
            'breadcrumb' => self::breadcrumb($product->category),
            'attributes' => self::attributeMatrix($product),
            'variants' => $product->variants->map(fn (ProductVariant $v) => [
                'id' => $v->id,
                'sku' => $v->sku,
                'regular_price' => $v->regular_price,
                'selling_price' => $v->selling_price,
                'discount_percent' => ProductVariant::discountPercent($v->regular_price, $v->selling_price),
                'is_default' => $v->is_default,
                'is_active' => $v->is_active,
                'attribute_value_ids' => $v->attributeValues->pluck('id')->all(),
                'availability' => $availability[$v->id],
            ])->all(),
            'images' => ProductImageResource::gallery($product->images),
        ];
    }

    /**
     * The options the product page renders as pickers: each attribute with only the values some
     * live variant uses, values in their configured order.
     *
     * @return list<array<string, mixed>>
     */
    private static function attributeMatrix(Product $product): array
    {
        $values = $product->variants->flatMap->attributeValues->unique('id');

        return $values->groupBy('attribute_id')->map(fn ($group) => [
            'id' => $group->first()->attribute->id,
            'code' => $group->first()->attribute->code,
            'name_en' => $group->first()->attribute->name_en,
            'name_bn' => $group->first()->attribute->name_bn,
            'display_type' => $group->first()->attribute->display_type,
            'values' => $group->sortBy([['sort_order', 'asc'], ['id', 'asc']])->map(fn (AttributeValue $v) => [
                'id' => $v->id, 'value_en' => $v->value_en, 'value_bn' => $v->value_bn, 'swatch_hex' => $v->swatch_hex,
            ])->values()->all(),
        ])->sortBy('id')->values()->all();
    }

    /**
     * Root first, ending with the product's primary category.
     *
     * @return list<array<string, mixed>>
     */
    private static function breadcrumb(Category $category): array
    {
        $ids = array_map('intval', explode('/', $category->path));

        return Category::whereIn('id', $ids)->select(['id', 'slug', 'name_en', 'name_bn', 'depth'])->orderBy('depth')->get()
            ->map(fn (Category $c) => $c->only(['id', 'slug', 'name_en', 'name_bn']))->all();
    }
}
