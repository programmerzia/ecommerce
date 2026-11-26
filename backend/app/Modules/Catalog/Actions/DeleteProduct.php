<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/**
 * Soft delete: the product disappears from every listing but the row, its variants and its
 * images stay, because order items, stock rows and reviews refer to them. To hide a product
 * while keeping it editable, set its status to `archived` instead.
 */
class DeleteProduct
{
    public function __construct(private StockLedger $stock) {}

    public function handle(Product $product): void
    {
        DB::transaction(function () use ($product) {
            // Same rule as removing a variant: stock on hand (reserved is a part of it) must be zeroed first.
            // Checked under a lock on the counters, so no stock can arrive before the delete commits.
            $variants = ProductVariant::query()->where('product_id', $product->id)->get(['id', 'sku'])->keyBy('id');
            $stocked = $this->stock->variantsHoldingStock($variants->modelKeys());
            if ($stocked !== []) {
                throw new ApiException('VARIANT_HAS_STOCK', __('A product whose variants still have stock on hand or reserved cannot be deleted. Adjust their stock to zero or archive the product instead.'), 409, [
                    'skus' => $variants->only($stocked)->pluck('sku')->values()->all(),
                ]);
            }

            $product->delete();

            Audit::record('product.deleted', $product);
        });
    }
}
