<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\Vendor;
use App\Platform\Audit\Audit;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/** Creates a product with its variants and categories in one transaction. It belongs to the house vendor (ADR-016). */
class CreateProduct
{
    public function __construct(private ProductWriter $writer) {}

    /** @param  array<string, mixed>  $data  Already validated by StoreProductRequest. */
    public function handle(array $data): Product
    {
        try {
            return DB::transaction(function () use ($data) {
                $variants = Arr::pull($data, 'variants');
                $additional = Arr::pull($data, 'additional_category_ids', []);

                $product = new Product($data);
                $product->forceFill([
                    'vendor_id' => Vendor::houseId(),
                    'published_at' => ($data['status'] ?? null) === ProductStatus::Active->value ? now() : null,
                ])->save();

                $this->writer->syncCategories($product, $additional);
                $this->writer->syncVariants($product, $variants);
                $this->writer->refreshSearchText($product);

                $product->refresh();
                Audit::record('product.created', $product, null, $this->writer->snapshot($product));

                return $product->load(Product::adminRelations());
            });
        } catch (UniqueConstraintViolationException) {
            throw DuplicateProductKey::exception();
        }
    }
}
