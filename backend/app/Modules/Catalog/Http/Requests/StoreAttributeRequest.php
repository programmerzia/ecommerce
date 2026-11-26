<?php

namespace App\Modules\Catalog\Http\Requests;

use App\Modules\Catalog\Models\Attribute;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAttributeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('catalog.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'max:50', 'regex:/^[a-z][a-z0-9_]*$/', 'unique:attributes,code'],
            'name_en' => ['required', 'string', 'max:255'],
            'name_bn' => ['required', 'string', 'max:255'],
            'display_type' => ['sometimes', Rule::in(Attribute::DISPLAY_TYPES)],
            'values' => ['sometimes', 'array', 'max:200'],
            'values.*.value_en' => ['required', 'string', 'max:255', 'distinct:ignore_case'],
            'values.*.value_bn' => ['required', 'string', 'max:255'],
            'values.*.swatch_hex' => ['nullable', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ];
    }
}
