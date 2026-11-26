<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Platform\Audit\Audit;
use App\Platform\Media\Media;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Changes alt text or the variant link, or replaces the file (the old file is deleted after commit). */
class UpdateProductImage
{
    /**
     * @param  array<string, mixed>  $data  Already validated by UpdateProductImageRequest.
     * @return Collection<int, ProductImage>
     */
    public function handle(Product $product, ProductImage $image, array $data): Collection
    {
        $columns = ['path', 'variant_id', 'alt_en', 'alt_bn'];
        $oldPath = $image->path;

        $gallery = DB::transaction(function () use ($product, $image, $data, $columns) {
            $before = $image->only($columns);
            $image->update($data);
            Media::attach($image->path);

            Audit::record('product_image.updated', $product, $before, $image->only($columns));

            return ProductImage::where('product_id', $product->id)->orderBy('sort_order')->orderBy('id')->get();
        });

        // Files are not transactional: remove the replaced one only once the new row is committed.
        if ($image->path !== $oldPath) {
            Media::delete($oldPath);
        }

        return $gallery;
    }
}
