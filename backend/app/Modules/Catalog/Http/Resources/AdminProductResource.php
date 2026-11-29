<?php

namespace App\Modules\Catalog\Http\Resources;

use App\Modules\Catalog\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Admin shape of a product (list and detail). Load Product::adminRelations() first.
 * Variants carry purchase_cost, so the public endpoints (CAT-05/06) get their own resources.
 */
class AdminProductResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'vendor_id' => $this->vendor_id,
            'slug' => $this->slug,
            'name_en' => $this->name_en,
            'name_bn' => $this->name_bn,
            'short_description_en' => $this->short_description_en,
            'short_description_bn' => $this->short_description_bn,
            'description_en' => $this->description_en,
            'description_bn' => $this->description_bn,
            'status' => $this->status,
            'is_featured' => $this->is_featured,
            'cod_allowed' => $this->cod_allowed,
            'weight_grams' => $this->weight_grams,
            'min_price' => $this->min_price,
            'max_price' => $this->max_price,
            'rating' => ['average' => (float) $this->rating_avg, 'count' => $this->rating_count],
            'sold_count' => $this->sold_count,
            'meta_title_en' => $this->meta_title_en,
            'meta_title_bn' => $this->meta_title_bn,
            'meta_description_en' => $this->meta_description_en,
            'meta_description_bn' => $this->meta_description_bn,
            'published_at' => $this->published_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'brand' => $this->whenLoaded('brand', fn () => $this->brand?->only(['id', 'slug', 'name_en', 'name_bn'])),
            'category' => $this->whenLoaded('category', fn () => $this->category->only(['id', 'slug', 'name_en', 'name_bn', 'path'])),
            'additional_categories' => $this->whenLoaded('categories', fn () => $this->categories
                ->reject(fn (Category $c) => $c->id === $this->category_id)
                ->map(fn (Category $c) => $c->only(['id', 'slug', 'name_en', 'name_bn']))
                ->values()->all()),
            'variants' => AdminProductVariantResource::collection($this->whenLoaded('variants')),
            'images' => $this->whenLoaded('images', fn () => ProductImageResource::gallery($this->images)),
        ];
    }
}
