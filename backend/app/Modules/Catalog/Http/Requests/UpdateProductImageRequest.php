<?php

namespace App\Modules\Catalog\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Any subset. A new `path` replaces the file; the old file is deleted. */
class UpdateProductImageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('catalog.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'path' => ['sometimes', ...StoreProductImageRequest::pathRules($this->route('image')->id)],
            'variant_id' => ['sometimes', ...StoreProductImageRequest::variantRules($this->route('product')->id)],
            'alt_en' => ['sometimes', 'nullable', 'string', 'max:255'],
            'alt_bn' => ['sometimes', 'nullable', 'string', 'max:255'],
        ];
    }
}
