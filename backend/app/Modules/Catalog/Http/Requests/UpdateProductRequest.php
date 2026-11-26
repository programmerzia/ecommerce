<?php

namespace App\Modules\Catalog\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Any subset of the product fields. When `variants` is sent it is the complete new list:
 * items with `id` change that variant (any subset of its fields), items without `id` are new
 * (sku and both prices required), and live variants left out are removed (soft delete).
 */
class UpdateProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('catalog.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $base = ProductRules::product();
        $rules = array_map(fn (array $r) => ['sometimes', ...$r], $base);

        // Not `sometimes`: that would skip the required_without check when the field is absent.
        foreach (['variants.*.sku', 'variants.*.regular_price', 'variants.*.selling_price'] as $field) {
            $rules[$field] = ['required_without:variants.*.id', ...$base[$field]];
        }

        return $rules + [
            'slug' => ['sometimes', 'string', 'max:255', 'alpha_dash:ascii', Rule::unique('products', 'slug')->ignore($this->route('product'))],
            // Ownership (the variant belongs to this product) is checked by ProductWriter.
            'variants.*.id' => ['sometimes', 'integer', 'distinct'],
        ];
    }
}
