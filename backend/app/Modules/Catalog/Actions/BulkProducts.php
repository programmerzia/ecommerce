<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Models\Product;
use App\Platform\Http\ApiException;
use App\Platform\Http\BulkResult;

/**
 * Activate, deactivate (archive), delete or re-file up to 100 products. Each product goes through the same Action as
 * the single-product endpoints (own transaction and audit row), so a product that cannot take the change (for
 * example a delete while it still has stock) is reported alone and the others carry on.
 */
class BulkProducts
{
    public function __construct(private UpdateProduct $update, private DeleteProduct $delete) {}

    /**
     * @param  array<string, mixed>  $data  validated by BulkProductsRequest
     * @return array<string, mixed> see BulkResult; each result's `id` is the product id
     */
    public function handle(array $data): array
    {
        $action = $data['action'];

        return BulkResult::run($action, array_values(array_unique(array_map('intval', $data['ids']))), function (int $id) use ($action, $data) {
            $product = Product::query()->find($id);
            if ($product === null) {
                throw new ApiException('NOT_FOUND', __('Product not found.'), 404);
            }

            match ($action) {
                'activate' => $this->update->handle($product, ['status' => 'active']),
                'deactivate' => $this->update->handle($product, ['status' => 'archived']),
                'set_category' => $this->update->handle($product, ['category_id' => (int) $data['category_id']]),
                'set_brand' => $this->update->handle($product, ['brand_id' => $data['brand_id'] ?? null]),
                'delete' => $this->delete->handle($product),
            };
        });
    }
}
