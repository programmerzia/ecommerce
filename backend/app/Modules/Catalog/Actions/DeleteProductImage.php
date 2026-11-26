<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Platform\Audit\Audit;
use App\Platform\Media\Media;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Removes an image from the gallery and deletes its file (after commit). The next image becomes primary. */
class DeleteProductImage
{
    /** @return Collection<int, ProductImage> */
    public function handle(Product $product, ProductImage $image): Collection
    {
        $gallery = DB::transaction(function () use ($product, $image) {
            $image->delete();

            Audit::record('product_image.deleted', $product, $image->only(['id', 'path', 'variant_id']));

            return ProductImage::where('product_id', $product->id)->orderBy('sort_order')->orderBy('id')->get();
        });

        Media::delete($image->path);

        return $gallery;
    }
}
