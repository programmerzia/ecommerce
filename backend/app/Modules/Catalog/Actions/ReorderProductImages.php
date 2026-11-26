<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Sets the gallery order. `ids` must list every image of the product exactly once; the first becomes primary. */
class ReorderProductImages
{
    /**
     * @param  list<int>  $ids
     * @return Collection<int, ProductImage>
     */
    public function handle(Product $product, array $ids): Collection
    {
        return DB::transaction(function () use ($product, $ids) {
            Product::query()->whereKey($product->id)->lockForUpdate()->first(['id']);

            $current = ProductImage::where('product_id', $product->id)->orderBy('sort_order')->orderBy('id')->pluck('id')->all();
            $given = array_map('intval', $ids);

            if (count($given) !== count($current) || array_diff($current, $given) !== []) {
                throw new ApiException('VALIDATION_FAILED', __('Validation failed'), 422, [
                    'ids' => [__('List every image of the product exactly once.')],
                ]);
            }

            foreach ($given as $position => $id) {
                ProductImage::whereKey($id)->update(['sort_order' => $position]);
            }

            Audit::record('product_image.reordered', $product, ['ids' => $current], ['ids' => $given]);

            return ProductImage::where('product_id', $product->id)->orderBy('sort_order')->orderBy('id')->get();
        });
    }
}
