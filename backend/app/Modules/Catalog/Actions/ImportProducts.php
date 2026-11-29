<?php

namespace App\Modules\Catalog\Actions;

use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Platform\Http\ApiException;
use App\Platform\Support\Csv;
use Throwable;

/**
 * CAT-10 CSV import. One row per SKU, columns as the export writes them (`sku`, `name_en`, `name_bn`,
 * `category_slug`, `brand_slug`, `regular_price`, `selling_price`, `purchase_cost`, `status`; `slug` for a new product).
 *
 *  - SKU exists: the variant's prices and cost change, and so do the product's names, category, brand and status
 *    (only the columns that are filled in).
 *  - SKU is new: a product with this one variant is created (draft unless `status` says otherwise). It needs
 *    name_en, name_bn, category_slug, regular_price and selling_price.
 *  - Stock is never touched: it belongs to Inventory.
 *
 * Every row is checked first. With `dry_run` nothing is written. A real run applies each valid row through
 * CreateProduct / UpdateProduct (own transaction and audit row) and reports the rows that failed.
 */
class ImportProducts
{
    private const MAX_ROWS = 1000;

    public function __construct(private CreateProduct $create, private UpdateProduct $update) {}

    /** @return array<string, mixed> */
    public function handle(string $path, bool $dryRun): array
    {
        $csv = Csv::read($path, self::MAX_ROWS);
        if (! in_array('sku', $csv['headers'], true)) {
            $message = __('The file needs a sku column.');
            throw new ApiException('VALIDATION_FAILED', $message, 422, ['file' => [$message]]);
        }

        $categories = Category::query()->pluck('id', 'slug')->all();
        $brands = Brand::query()->pluck('id', 'slug')->all();
        $variants = ProductVariant::query()->whereIn('sku', array_column(array_column($csv['rows'], 'data'), 'sku'))->pluck('id', 'sku')->mapWithKeys(fn ($id, $sku) => [strtolower($sku) => $id])->all();
        $skusInFile = [];

        $rows = [];
        foreach ($csv['rows'] as $line) {
            $d = $line['data'];
            $sku = $d['sku'] ?? '';
            $variantId = $variants[strtolower($sku)] ?? null;
            $errors = [];

            if ($sku === '' || ! preg_match('/^[A-Za-z0-9][A-Za-z0-9._\/-]{0,63}$/', $sku)) {
                $errors[] = __('The SKU is missing or has characters that are not allowed.');
            } elseif (isset($skusInFile[strtolower($sku)])) {
                $errors[] = __('This SKU appears twice in the file.');
            }
            $skusInFile[strtolower($sku)] = true;

            $regular = $this->price($d, 'regular_price', $errors);
            $selling = $this->price($d, 'selling_price', $errors);
            $cost = $this->price($d, 'purchase_cost', $errors);
            if ($regular !== null && $selling !== null && $selling > $regular) {
                $errors[] = __('The selling price cannot be higher than the regular price.');
            }

            $categoryId = null;
            if (($d['category_slug'] ?? '') !== '') {
                $categoryId = $categories[$d['category_slug']] ?? null;
                if ($categoryId === null) {
                    $errors[] = __('Unknown category slug.');
                }
            }
            $brandId = null;
            if (($d['brand_slug'] ?? '') !== '') {
                $brandId = $brands[$d['brand_slug']] ?? null;
                if ($brandId === null) {
                    $errors[] = __('Unknown brand slug.');
                }
            }
            $status = ($d['status'] ?? '') === '' ? null : ProductStatus::tryFrom($d['status']);
            if (($d['status'] ?? '') !== '' && $status === null) {
                $errors[] = __('The status must be draft, active or archived.');
            }

            if ($variantId === null && $errors === []) {
                foreach (['name_en', 'name_bn'] as $required) {
                    if (($d[$required] ?? '') === '') {
                        $errors[] = __('A new product needs :field.', ['field' => $required]);
                    }
                }
                if ($categoryId === null && ($d['category_slug'] ?? '') === '') {
                    $errors[] = __('A new product needs :field.', ['field' => 'category_slug']);
                }
                if ($regular === null || $selling === null) {
                    $errors[] = __('A new product needs :field.', ['field' => 'regular_price, selling_price']);
                }
            }

            $rows[] = [
                'row' => $line['row'], 'sku' => $sku, 'action' => $variantId === null ? 'create' : 'update', 'variant_id' => $variantId,
                'status' => $errors === [] ? 'ok' : 'error', 'message' => $errors === [] ? null : implode(' ', $errors),
                '_input' => compact('d', 'regular', 'selling', 'cost', 'categoryId', 'brandId', 'status'),
            ];
        }

        $applied = 0;
        if (! $dryRun) {
            foreach ($rows as &$r) {
                if ($r['status'] !== 'ok') {
                    continue;
                }
                try {
                    $r['action'] === 'create' ? $this->createRow($r['_input'], $r['sku']) : $this->updateRow($r['_input'], $r['variant_id']);
                    $r['status'] = 'applied';
                    $applied++;
                } catch (ApiException $e) {
                    $r['status'] = 'error';
                    $r['message'] = collect($e->errors ?? [])->flatten()->implode(' ') ?: $e->getMessage();
                } catch (Throwable $e) {
                    report($e);
                    $r['status'] = 'error';
                    $r['message'] = __('Something went wrong');
                }
            }
            unset($r);
        }

        $rows = array_map(function (array $r) {
            unset($r['_input']);

            return $r;
        }, $rows);
        $statuses = array_count_values(array_column($rows, 'status'));
        $actions = array_count_values(array_column(array_filter($rows, fn ($r) => $r['status'] !== 'error'), 'action'));

        return [
            'dry_run' => $dryRun,
            'total' => count($rows),
            'valid' => ($statuses['ok'] ?? 0) + ($statuses['applied'] ?? 0),
            'invalid' => $statuses['error'] ?? 0,
            'to_create' => $actions['create'] ?? 0,
            'to_update' => $actions['update'] ?? 0,
            'applied' => $applied,
            'rows' => $rows,
        ];
    }

    /**
     * Poisha from a taka column ("1450" or "1450.50"); null when the cell is empty (an error is added when it is malformed).
     *
     * @param  array<string, string>  $d
     * @param  list<string>  $errors
     */
    private function price(array $d, string $column, array &$errors): ?int
    {
        $value = $d[$column] ?? '';
        if ($value === '') {
            return null;
        }
        if (! preg_match('/^(\d{1,10})(?:\.(\d{1,2}))?$/', $value, $m)) {
            $errors[] = __(':field must be an amount in taka, such as 1450 or 1450.50.', ['field' => $column]);

            return null;
        }

        return ((int) $m[1]) * 100 + (int) str_pad($m[2] ?? '', 2, '0');
    }

    /** @param  array<string, mixed>  $in */
    private function createRow(array $in, string $sku): void
    {
        $d = $in['d'];
        $this->create->handle([
            'slug' => $this->freeSlug(($d['slug'] ?? '') !== '' ? $d['slug'] : strtolower(preg_replace('/[^A-Za-z0-9]+/', '-', $sku))),
            'name_en' => $d['name_en'],
            'name_bn' => $d['name_bn'],
            'category_id' => $in['categoryId'],
            'brand_id' => $in['brandId'],
            'status' => ($in['status'] ?? ProductStatus::Draft)->value,
            'variants' => [[
                'sku' => $sku, 'regular_price' => $in['regular'], 'selling_price' => $in['selling'],
                'purchase_cost' => $in['cost'], 'is_default' => true, 'is_active' => true, 'attribute_value_ids' => [],
            ]],
        ]);
    }

    /** @param  array<string, mixed>  $in */
    private function updateRow(array $in, int $variantId): void
    {
        $d = $in['d'];
        $variant = ProductVariant::query()->findOrFail($variantId);
        $product = Product::query()->findOrFail($variant->product_id);

        $data = array_filter([
            'name_en' => ($d['name_en'] ?? '') !== '' ? $d['name_en'] : null,
            'name_bn' => ($d['name_bn'] ?? '') !== '' ? $d['name_bn'] : null,
            'category_id' => $in['categoryId'],
            'brand_id' => $in['brandId'],
            'status' => $in['status']?->value,
        ], fn ($v) => $v !== null);

        if ($in['regular'] !== null || $in['selling'] !== null || $in['cost'] !== null) {
            // The writer makes the variants exactly the list it gets, so every live variant is listed; only this one changes.
            $data['variants'] = ProductVariant::query()->where('product_id', $product->id)->orderBy('sort_order')->orderBy('id')->pluck('id')
                ->map(fn ($id) => $id === $variant->id
                    ? array_filter(['id' => $id, 'regular_price' => $in['regular'], 'selling_price' => $in['selling'], 'purchase_cost' => $in['cost']], fn ($v) => $v !== null)
                    : ['id' => $id])->values()->all();
        }

        if ($data !== []) {
            $this->update->handle($product, $data);
        }
    }

    private function freeSlug(string $slug): string
    {
        $slug = trim(substr($slug, 0, 240), '-') ?: 'product';
        $candidate = $slug;
        for ($n = 2; Product::withTrashed()->where('slug', $candidate)->exists(); $n++) {
            $candidate = $slug.'-'.$n;
        }

        return $candidate;
    }
}
