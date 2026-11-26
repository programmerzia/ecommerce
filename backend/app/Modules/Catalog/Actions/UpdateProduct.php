<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Models\Product;
use App\Platform\Audit\Audit;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/**
 * Updates a product and, when `variants` is sent, makes its variants exactly that list
 * (see ProductWriter::syncVariants). Each price change writes its own audit row.
 */
class UpdateProduct
{
    public function __construct(private ProductWriter $writer) {}

    /** @param  array<string, mixed>  $data  Already validated by UpdateProductRequest. */
    public function handle(Product $product, array $data): Product
    {
        try {
            return DB::transaction(function () use ($product, $data) {
                // Serialises concurrent edits of the same product (the variant diff reads, then writes).
                $product = Product::query()->lockForUpdate()->findOrFail($product->id);
                $before = $this->writer->snapshot($product);
                $oldPrimary = $product->category_id;

                $hasVariants = array_key_exists('variants', $data);
                $variants = Arr::pull($data, 'variants');
                $hasAdditional = array_key_exists('additional_category_ids', $data);
                $additional = Arr::pull($data, 'additional_category_ids');

                $product->fill($data);
                if ($product->status === ProductStatus::Active && $product->published_at === null) {
                    $product->published_at = now();
                }
                $product->save();

                if ($hasAdditional || $product->category_id !== $oldPrimary) {
                    $additional = $hasAdditional
                        ? ($additional ?? [])
                        : $product->categories()->pluck('categories.id')->reject(fn ($id) => $id === $oldPrimary)->all();
                    $this->writer->syncCategories($product, $additional);
                }

                $changes = $hasVariants ? $this->writer->syncVariants($product, $variants) : ['added' => [], 'removed' => []];
                $this->writer->refreshSearchText($product);

                $product->refresh();
                Audit::record('product.updated', $product, $before, $this->writer->snapshot($product) + [
                    'variants_added' => $changes['added'],
                    'variants_removed' => $changes['removed'],
                ]);

                return $product->load(Product::adminRelations());
            });
        } catch (UniqueConstraintViolationException) {
            throw DuplicateProductKey::exception();
        }
    }
}
