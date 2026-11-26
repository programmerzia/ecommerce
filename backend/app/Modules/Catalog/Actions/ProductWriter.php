<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Events\VariantCreated;
use App\Modules\Catalog\Models\AttributeValue;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Catalog\Support\ProductSearchText;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use App\Platform\Money\Money;
use Illuminate\Support\Collection;

/**
 * The only writer of a product's variants, its `product_categories` rows and its price range.
 * Used by CreateProduct and UpdateProduct; call it only inside a DB transaction.
 *
 * Invariants checked here, before the database constraints are reached, so the admin form gets
 * field-level errors (`variants.2.selling_price`):
 *  - at least one live variant;
 *  - selling_price <= regular_price;
 *  - SKUs unique across every variant ever created (removed ones included);
 *  - every variant uses the same attributes, one value per attribute, and no two share a combination;
 *  - exactly one default variant.
 *
 * Stock (Inventory, through its contract only): each new variant dispatches VariantCreated, on which
 * Inventory creates its counter row in this same transaction; a variant with stock on hand cannot be
 * removed (VARIANT_HAS_STOCK), checked under a lock so no stock can arrive before the removal commits.
 */
class ProductWriter
{
    public function __construct(private StockLedger $stock) {}

    /** product_categories holds the primary category plus the additional ones. */
    public function syncCategories(Product $product, array $additionalIds): void
    {
        $product->categories()->sync(array_values(array_unique([$product->category_id, ...array_map('intval', $additionalIds)])));
    }

    /**
     * Makes the product's live variants exactly `$items`, in that order. An item with `id` changes that
     * variant (fields not sent keep their value); an item without `id` creates one; a live variant
     * not listed is removed (soft delete, so order history and stock rows keep their reference).
     *
     * @param  list<array<string, mixed>>  $items  Validated by Store/UpdateProductRequest. Money is integer poisha.
     * @return array{added: list<string>, removed: list<string>} SKUs, for the caller's audit row
     */
    public function syncVariants(Product $product, array $items): array
    {
        /** @var Collection<int, ProductVariant> $existing */
        $existing = ProductVariant::query()
            ->where('product_id', $product->id)
            ->with('attributeValues:attribute_values.id,attribute_values.attribute_id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        // FormRequest::validated() can rebuild a wildcard array with its keys out of order: the
        // request order is the display order, so restore it (keys stay the request indices for errors).
        ksort($items);
        $final = $this->resolve($items, $existing);

        $keptIds = array_values(array_filter(array_map(fn ($v) => $v['model']?->id, $final)));
        $removed = $existing->except($keptIds);
        $this->remove($removed);

        // Free the unique keys the kept variants are about to change, so swapping two SKUs,
        // two combinations or the default flag inside one request cannot collide midway.
        foreach ($final as $v) {
            $model = $v['model'];
            if ($model && ($model->sku !== $v['sku'] || $model->combination_key !== $v['combination_key'] || $model->is_default !== $v['is_default'])) {
                $placeholder = ['sku' => '#'.$model->id, 'combination_key' => '#'.$model->id, 'is_default' => false];
                ProductVariant::whereKey($model->id)->update($placeholder);
                $model->forceFill($placeholder)->syncOriginalAttributes(array_keys($placeholder));   // so the real values are saved below
            }
        }

        $added = [];
        foreach (array_values($final) as $position => $v) {
            $variant = $v['model'] ?? new ProductVariant;
            $before = $variant->exists ? $variant->priceSnapshot() : null;
            $oldValueIds = $variant->exists ? $variant->attributeValues->pluck('id')->sort()->values()->all() : null;

            $variant->fill([
                'sku' => $v['sku'],
                'regular_price' => $v['regular_price'],
                'selling_price' => $v['selling_price'],
                'purchase_cost' => $v['purchase_cost'],
                'weight_grams' => $v['weight_grams'],
                'is_default' => $v['is_default'],
                'is_active' => $v['is_active'],
                'sort_order' => $position,
            ]);
            $variant->forceFill(['product_id' => $product->id, 'combination_key' => $v['combination_key']]);
            $variant->save();

            if ($oldValueIds === null) {
                $variant->attributeValues()->attach($v['value_ids']);
                $added[] = $variant->sku;
                event(new VariantCreated($variant->id, $product->id));
            } elseif ($oldValueIds !== $v['value_ids']) {
                $variant->attributeValues()->sync($v['value_ids']);
            }

            if ($before !== null && $before !== $variant->priceSnapshot()) {
                Audit::record('product_variant.price_changed', $variant, $before, $variant->priceSnapshot());
            }
        }

        $this->refreshPriceRange($product);

        return ['added' => $added, 'removed' => $removed->pluck('sku')->values()->all()];
    }

    /** min_price / max_price: the selling-price range of the live, active variants (null when none). */
    public function refreshPriceRange(Product $product): void
    {
        $range = ProductVariant::query()
            ->where('product_id', $product->id)
            ->where('is_active', true)
            ->toBase()
            ->selectRaw('min(selling_price) as min_price, max(selling_price) as max_price')
            ->first();

        $product->forceFill([
            'min_price' => $range->min_price === null ? null : Money::fromDecimal((string) $range->min_price),
            'max_price' => $range->max_price === null ? null : Money::fromDecimal((string) $range->max_price),
        ])->save();
    }

    /** Rebuilds the product's `search_text` (names, brand, categories, SKUs); call last, after categories and variants are written. */
    public function refreshSearchText(Product $product): void
    {
        ProductSearchText::refresh([$product->id]);
    }

    /** @return array<string, mixed> Product columns and variant prices, for product.created / product.updated. */
    public function snapshot(Product $product): array
    {
        return $product->only($product->getFillable()) + [
            'variants' => ProductVariant::where('product_id', $product->id)->orderBy('sort_order')->get()
                ->map(fn (ProductVariant $v) => ['sku' => $v->sku] + $v->priceSnapshot())->all(),
        ];
    }

    /**
     * Merges each item with the variant it changes and checks every invariant over the final set.
     *
     * @param  Collection<int, ProductVariant>  $existing
     * @return array<int, array<string, mixed>>
     */
    private function resolve(array $items, Collection $existing): array
    {
        $errors = [];
        $final = [];

        if ($items === []) {
            $this->fail(['variants' => [__('A product needs at least one variant.')]]);
        }

        foreach ($items as $i => $item) {
            $model = null;
            if (isset($item['id'])) {
                $model = $existing->get((int) $item['id']);
                if ($model === null) {
                    $errors["variants.$i.id"][] = __('This variant does not belong to the product.');

                    continue;
                }
            }

            $regular = $this->money($item, 'regular_price', $model);
            $selling = $this->money($item, 'selling_price', $model);
            $sku = array_key_exists('sku', $item) ? trim((string) $item['sku']) : $model?->sku;

            if ($sku === null || $sku === '' || $regular === null || $selling === null) {
                $errors["variants.$i"][] = __('A new variant needs a SKU, a regular price and a selling price.');

                continue;
            }
            if ($selling->greaterThan($regular)) {
                $errors["variants.$i.selling_price"][] = __('The selling price cannot be higher than the regular price.');
            }

            $valueIds = array_key_exists('attribute_value_ids', $item)
                ? array_map('intval', $item['attribute_value_ids'] ?? [])
                : ($model ? $model->attributeValues->pluck('id')->all() : []);
            $valueIds = array_values(array_unique($valueIds));
            sort($valueIds);

            $final[$i] = [
                'model' => $model,
                'sku' => $sku,
                'regular_price' => $regular,
                'selling_price' => $selling,
                'purchase_cost' => $this->money($item, 'purchase_cost', $model),
                'weight_grams' => array_key_exists('weight_grams', $item) ? $item['weight_grams'] : $model?->weight_grams,
                'is_active' => (bool) ($item['is_active'] ?? $model?->is_active ?? true),
                'explicit_default' => ($item['is_default'] ?? null) === true,
                'was_default' => (bool) $model?->is_default,
                'value_ids' => $valueIds,
                'combination_key' => implode('-', $valueIds),
            ];
        }

        $errors = array_merge_recursive($errors, $this->checkSkus($final), $this->checkCombinations($final));

        $explicit = array_keys(array_filter($final, fn ($v) => $v['explicit_default']));
        if (count($explicit) > 1) {
            $errors['variants'][] = __('Only one variant can be the default.');
        }

        if ($errors !== []) {
            $this->fail($errors);
        }

        $default = $explicit[0]
            ?? array_key_first(array_filter($final, fn ($v) => $v['was_default']))
            ?? array_key_first($final);

        foreach (array_keys($final) as $i) {
            $final[$i]['is_default'] = $i === $default;
        }

        return $final;
    }

    /** @return array<string, list<string>> */
    private function checkSkus(array $final): array
    {
        $errors = [];
        $seen = [];
        foreach ($final as $i => $v) {
            $key = mb_strtolower($v['sku']);
            if (isset($seen[$key])) {
                $errors["variants.$i.sku"][] = __('Two variants cannot share a SKU.');
            }
            $seen[$key] = true;
        }

        $ownIds = array_values(array_filter(array_map(fn ($v) => $v['model']?->id, $final)));
        $taken = ProductVariant::withTrashed()
            ->whereIn('sku', array_column($final, 'sku'))
            ->whereNotIn('id', $ownIds === [] ? [0] : $ownIds)
            ->pluck('sku')
            ->map(fn ($sku) => mb_strtolower($sku))
            ->all();

        foreach ($final as $i => $v) {
            if (in_array(mb_strtolower($v['sku']), $taken, true)) {
                $errors["variants.$i.sku"][] = __('This SKU is already in use. SKUs of removed variants are not reused.');
            }
        }

        return $errors;
    }

    /** @return array<string, list<string>> */
    private function checkCombinations(array $final): array
    {
        $errors = [];
        $allIds = array_values(array_unique(array_merge([], ...array_column($final, 'value_ids'))));
        $attributeOf = $allIds === [] ? [] : AttributeValue::whereIn('id', $allIds)->pluck('attribute_id', 'id')->all();

        $axes = [];
        $combinations = [];
        foreach ($final as $i => $v) {
            $attributes = array_map(fn ($id) => $attributeOf[$id] ?? null, $v['value_ids']);

            if (in_array(null, $attributes, true)) {
                $errors["variants.$i.attribute_value_ids"][] = __('Unknown attribute value.');

                continue;
            }
            if (count(array_unique($attributes)) !== count($attributes)) {
                $errors["variants.$i.attribute_value_ids"][] = __('A variant can have only one value per attribute.');
            }
            if (isset($combinations[$v['combination_key']])) {
                $errors["variants.$i.attribute_value_ids"][] = __('Another variant already has this combination of attribute values.');
            }

            sort($attributes);
            $axes[implode(',', array_unique($attributes))] = true;
            $combinations[$v['combination_key']] = true;
        }

        if (count($axes) > 1) {
            $errors['variants'][] = __('All variants of a product must use the same attributes.');
        }

        return $errors;
    }

    /** @param  Collection<int, ProductVariant>  $variants */
    private function remove(Collection $variants): void
    {
        if ($variants->isEmpty()) {
            return;
        }

        $stocked = $this->stock->variantsHoldingStock($variants->modelKeys());
        if ($stocked !== []) {
            throw new ApiException('VARIANT_HAS_STOCK', __('A variant that still has stock on hand or reserved cannot be removed. Adjust its stock to zero or deactivate it instead.'), 409, [
                'skus' => $variants->only($stocked)->pluck('sku')->values()->all(),
            ]);
        }

        // Their images stay in the product gallery, no longer tied to a variant.
        ProductImage::whereIn('variant_id', $variants->modelKeys())->update(['variant_id' => null]);

        foreach ($variants as $variant) {
            $variant->delete();
        }
    }

    private function money(array $item, string $field, ?ProductVariant $model): ?Money
    {
        if (! array_key_exists($field, $item)) {
            return $model?->{$field};
        }

        return $item[$field] === null ? null : Money::fromPoisha((int) $item[$field]);
    }

    /** @param  array<string, list<string>>  $errors */
    private function fail(array $errors): never
    {
        throw new ApiException('VALIDATION_FAILED', __('Validation failed'), 422, $errors);
    }
}
