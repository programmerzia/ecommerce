<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Support\Str;

/**
 * A draft copy of a product: a new slug (`<slug>-copy`, `-copy-2` ...), new SKUs (`<sku>-COPY`, `-COPY2` ...), the same
 * texts, categories, brand, SEO fields, attributes and prices. Zero stock (the counters start empty), not featured, and
 * no images: image files belong to one product, so the copy gets its own pictures.
 */
class DuplicateProduct
{
    public function __construct(private CreateProduct $create) {}

    public function handle(Product $source): Product
    {
        $source->load(['variants.attributeValues:attribute_values.id', 'categories:id']);

        $taken = [];
        $variants = $source->variants->map(function (ProductVariant $v) use (&$taken) {
            $sku = $this->freeSku($v->sku, $taken);
            $taken[] = strtolower($sku);

            return [
                'sku' => $sku,
                'regular_price' => $v->regular_price->poisha,
                'selling_price' => $v->selling_price->poisha,
                'purchase_cost' => $v->purchase_cost?->poisha,
                'weight_grams' => $v->weight_grams,
                'is_default' => $v->is_default,
                'is_active' => $v->is_active,
                'attribute_value_ids' => $v->attributeValues->pluck('id')->all(),
            ];
        })->values()->all();

        return $this->create->handle([
            'slug' => $this->freeSlug($source->slug),
            'name_en' => $source->name_en,
            'name_bn' => $source->name_bn,
            'category_id' => $source->category_id,
            'additional_category_ids' => $source->categories->pluck('id')->reject(fn ($id) => $id === $source->category_id)->values()->all(),
            'brand_id' => $source->brand_id,
            'short_description_en' => $source->short_description_en,
            'short_description_bn' => $source->short_description_bn,
            'description_en' => $source->description_en,
            'description_bn' => $source->description_bn,
            'status' => 'draft',
            'is_featured' => false,
            'cod_allowed' => $source->cod_allowed,
            'weight_grams' => $source->weight_grams,
            'meta_title_en' => $source->meta_title_en,
            'meta_title_bn' => $source->meta_title_bn,
            'meta_description_en' => $source->meta_description_en,
            'meta_description_bn' => $source->meta_description_bn,
            'variants' => $variants,
        ]);
    }

    private function freeSlug(string $slug): string
    {
        $base = Str::limit($slug, 245, '').'-copy';
        $candidate = $base;
        for ($n = 2; Product::withTrashed()->where('slug', $candidate)->exists(); $n++) {
            $candidate = $base.'-'.$n;
        }

        return $candidate;
    }

    /** @param  list<string>  $taken  SKUs picked for the other variants of this copy */
    private function freeSku(string $sku, array $taken): string
    {
        $base = substr($sku, 0, 54).'-COPY';
        $candidate = $base;
        for ($n = 2; in_array(strtolower($candidate), $taken, true) || ProductVariant::withTrashed()->where('sku', $candidate)->exists(); $n++) {
            $candidate = $base.$n;
        }

        return $candidate;
    }
}
