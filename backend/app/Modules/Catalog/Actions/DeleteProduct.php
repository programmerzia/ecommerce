<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Product;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

/**
 * Soft delete: the product disappears from every listing but the row, its variants and its
 * images stay, because order items, stock rows and reviews refer to them. To hide a product
 * while keeping it editable, set its status to `archived` instead.
 */
class DeleteProduct
{
    public function handle(Product $product): void
    {
        DB::transaction(function () use ($product) {
            $product->delete();

            Audit::record('product.deleted', $product);
        });
    }
}
