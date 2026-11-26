<?php

namespace App\Modules\Catalog\Http\Resources;

use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Catalog\Queries\StockAvailability;
use App\Platform\Media\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Storefront card (lists). Never exposes purchase_cost or any admin field.
 * Needs: brand, category, variants (active only, price columns), images loaded, and the `in_stock`
 * column from StockAvailability::selectInStockFlag() (true when any active variant has available stock).
 *
 * The price shown is that of the cheapest active variant (ties: the default one), which is the
 * "from" price that `min_price` sorting and filtering use; `max_price` tells the card when to
 * print "from".
 */
class PublicProductCardResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $variant = $this->variants
            ->sortBy([['selling_price.poisha', 'asc'], ['is_default', 'desc'], ['sort_order', 'asc'], ['id', 'asc']])
            ->first();
        $image = $this->images->first();

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name_en' => $this->name_en,
            'name_bn' => $this->name_bn,
            'brand' => $this->brand?->only(['slug', 'name_en', 'name_bn']),
            'category' => $this->category->only(['slug', 'name_en', 'name_bn']),
            'image' => Media::url($image?->path),
            'thumbnail_url' => Media::thumbnailUrl($image?->path),
            'variant_id' => $variant?->id,
            'regular_price' => $variant?->regular_price,
            'selling_price' => $variant?->selling_price,
            'max_price' => $this->max_price,
            'discount_percent' => $variant ? ProductVariant::discountPercent($variant->regular_price, $variant->selling_price) : 0,
            'in_stock' => $variant !== null && StockAvailability::productInStock($this->resource),
            'is_featured' => $this->is_featured,
            'rating' => ['average' => (float) $this->rating_avg, 'count' => $this->rating_count],
            'flash_sale' => null,   // Marketing module (flash sales) fills this later
        ];
    }
}
