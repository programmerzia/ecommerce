<?php

namespace App\Modules\Catalog\Http\Requests;

use App\Modules\Catalog\Enums\ProductStatus;
use Illuminate\Validation\Rule;

/**
 * Field rules shared by StoreProductRequest and UpdateProductRequest. Shape only: the cross-variant
 * invariants (SKU uniqueness, combinations, one default, selling <= regular) are checked by
 * ProductWriter against the final state, because an update may send only some fields.
 */
final class ProductRules
{
    /** DECIMAL(12,2) holds at most 9,999,999,999.99 taka. */
    public const MAX_POISHA = 999_999_999_999;

    public const SKU = 'regex:/^[A-Za-z0-9][A-Za-z0-9._\/-]*$/';

    /** @return array<string, mixed> */
    public static function product(): array
    {
        return [
            'name_en' => ['string', 'max:255'],
            'name_bn' => ['string', 'max:255'],
            'category_id' => ['integer', 'exists:categories,id,deleted_at,NULL'],
            'additional_category_ids' => ['nullable', 'array', 'max:20'],
            'additional_category_ids.*' => ['integer', 'distinct', 'exists:categories,id,deleted_at,NULL'],
            'brand_id' => ['nullable', 'integer', 'exists:brands,id,deleted_at,NULL'],
            'short_description_en' => ['nullable', 'string', 'max:500'],
            'short_description_bn' => ['nullable', 'string', 'max:500'],
            'description_en' => ['nullable', 'string', 'max:20000'],
            'description_bn' => ['nullable', 'string', 'max:20000'],
            'status' => [Rule::enum(ProductStatus::class)],
            'is_featured' => ['boolean'],
            'cod_allowed' => ['boolean'],
            'weight_grams' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'meta_title_en' => ['nullable', 'string', 'max:255'],
            'meta_title_bn' => ['nullable', 'string', 'max:255'],
            'meta_description_en' => ['nullable', 'string', 'max:500'],
            'meta_description_bn' => ['nullable', 'string', 'max:500'],
            'variants' => ['array', 'min:1', 'max:100'],
            'variants.*' => ['array'],
            'variants.*.sku' => ['string', 'max:64', self::SKU],
            'variants.*.regular_price' => ['integer', 'min:0', 'max:'.self::MAX_POISHA],
            'variants.*.selling_price' => ['integer', 'min:0', 'max:'.self::MAX_POISHA],
            'variants.*.purchase_cost' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_POISHA],
            'variants.*.weight_grams' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'variants.*.is_default' => ['boolean'],
            'variants.*.is_active' => ['boolean'],
            'variants.*.attribute_value_ids' => ['array', 'max:5'],
            'variants.*.attribute_value_ids.*' => ['integer', 'exists:attribute_values,id'],
        ];
    }
}
