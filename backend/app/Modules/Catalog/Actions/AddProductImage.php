<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Platform\Audit\Audit;
use App\Platform\Media\Media;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Adds an uploaded image (a path from POST /admin/uploads) to the end of the product's gallery. */
class AddProductImage
{
    /**
     * @param  array<string, mixed>  $data  Already validated by StoreProductImageRequest.
     * @return Collection<int, ProductImage> the product's gallery after the change
     */
    public function handle(Product $product, array $data): Collection
    {
        return DB::transaction(function () use ($product, $data) {
            Product::query()->whereKey($product->id)->lockForUpdate()->first(['id']);   // serialises sort_order

            $image = new ProductImage($data + ['sort_order' => (int) ProductImage::where('product_id', $product->id)->max('sort_order') + 1]);
            $image->product_id = $product->id;
            $image->save();
            Media::attach($image->path);

            Audit::record('product_image.created', $product, null, $image->only(['id', 'path', 'variant_id']));

            return ProductImage::where('product_id', $product->id)->orderBy('sort_order')->orderBy('id')->get();
        });
    }
}
