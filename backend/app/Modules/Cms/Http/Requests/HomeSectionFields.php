<?php

namespace App\Modules\Cms\Http\Requests;

use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Cms\Enums\HomeSectionType;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** The rules shared by StoreHomeSectionRequest and UpdateHomeSectionRequest, including the per-type `config` check. */
trait HomeSectionFields
{
    public const MAX_PRODUCTS = 24;

    public const MAX_CATEGORIES = 12;

    /** @return array<string, mixed> */
    protected function fieldRules(bool $creating): array
    {
        $req = $creating ? 'required' : 'sometimes';

        return [
            'type' => [$req, Rule::enum(HomeSectionType::class)],
            'title_en' => [$req, 'string', 'max:200'],
            'title_bn' => [$req, 'string', 'max:200'],
            'config' => ['nullable', 'array'],
            'config.limit' => ['sometimes', 'integer', 'min:1', 'max:'.self::MAX_PRODUCTS],
            'config.category_id' => ['sometimes', 'integer'],
            'config.product_ids' => ['sometimes', 'array', 'min:1', 'max:'.self::MAX_PRODUCTS],
            'config.product_ids.*' => ['integer', 'distinct'],
            'config.category_ids' => ['sometimes', 'array', 'min:1', 'max:'.self::MAX_CATEGORIES],
            'config.category_ids.*' => ['integer', 'distinct'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /** What the section's type needs in `config`, checked against the catalogue; and the schedule order. */
    protected function checkSection(Validator $validator, ?object $existing): void
    {
        if ($validator->errors()->isNotEmpty()) {
            return;
        }

        $data = $validator->getData();
        $type = HomeSectionType::tryFrom((string) ($data['type'] ?? $existing?->type?->value));
        $config = array_key_exists('config', $data) ? ($data['config'] ?? []) : ($existing?->config ?? []);
        $catalog = app(ProductCatalog::class);

        if ($type === HomeSectionType::CategoryProducts) {
            $id = $config['category_id'] ?? null;
            if ($id === null) {
                $validator->errors()->add('config.category_id', __('A category is required for this section.'));
            } elseif ($catalog->existingCategoryIds([(int) $id]) === []) {
                $validator->errors()->add('config.category_id', __('This category does not exist.'));
            }
        } elseif ($type === HomeSectionType::ManualProducts) {
            $ids = $config['product_ids'] ?? [];
            if ($ids === []) {
                $validator->errors()->add('config.product_ids', __('Pick at least one product.'));
            } elseif (count($catalog->existingProductIds($ids)) !== count($ids)) {
                $validator->errors()->add('config.product_ids', __('One of these products does not exist.'));
            }
        } elseif ($type === HomeSectionType::CategoryGrid) {
            $ids = $config['category_ids'] ?? [];
            if ($ids === []) {
                $validator->errors()->add('config.category_ids', __('Pick at least one category.'));
            } elseif (count($catalog->existingCategoryIds($ids)) !== count($ids)) {
                $validator->errors()->add('config.category_ids', __('One of these categories does not exist.'));
            }
        }

        $start = array_key_exists('starts_at', $data) ? $data['starts_at'] : $existing?->starts_at;
        $end = array_key_exists('ends_at', $data) ? $data['ends_at'] : $existing?->ends_at;
        if ($start !== null && $end !== null && strtotime((string) $end) <= strtotime((string) $start)) {
            $validator->errors()->add('ends_at', __('The end must be after the start.'));
        }
    }
}
