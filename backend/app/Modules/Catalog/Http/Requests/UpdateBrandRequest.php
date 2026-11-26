<?php

namespace App\Modules\Catalog\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateBrandRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('catalog.manage');
    }

    /**
     * `sometimes` = validate the field only when it is sent, so a client can update one field.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'slug' => ['sometimes', 'string', 'max:255', 'alpha_dash:ascii', Rule::unique('brands', 'slug')->ignore($this->route('brand'))],
            'name_en' => ['sometimes', 'string', 'max:255'],
            'name_bn' => ['sometimes', 'string', 'max:255'],
            'logo_path' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
