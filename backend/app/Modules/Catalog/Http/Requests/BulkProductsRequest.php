<?php

namespace App\Modules\Catalog\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** POST /admin/products/bulk. `set_category` needs `category_id`; `set_brand` needs `brand_id` (null removes the brand). */
class BulkProductsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('catalog.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['required', 'integer', 'min:1', 'distinct'],
            'action' => ['required', Rule::in(['activate', 'deactivate', 'delete', 'set_category', 'set_brand'])],
            'category_id' => ['required_if:action,set_category', 'integer', 'exists:categories,id,deleted_at,NULL'],
            'brand_id' => ['present_if:action,set_brand', 'nullable', 'integer', 'exists:brands,id,deleted_at,NULL'],
        ];
    }
}
