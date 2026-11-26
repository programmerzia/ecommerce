<?php

namespace App\Modules\Catalog\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('catalog.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $rules = ProductRules::product();

        foreach (['name_en', 'name_bn', 'category_id', 'variants', 'variants.*.sku', 'variants.*.regular_price', 'variants.*.selling_price'] as $field) {
            array_unshift($rules[$field], 'required');
        }
        foreach (['status', 'is_featured', 'cod_allowed', 'variants.*.is_default', 'variants.*.is_active', 'variants.*.attribute_value_ids'] as $field) {
            array_unshift($rules[$field], 'sometimes');
        }

        return $rules + [
            'slug' => ['required', 'string', 'max:255', 'alpha_dash:ascii', 'unique:products,slug'],
        ];
    }
}
