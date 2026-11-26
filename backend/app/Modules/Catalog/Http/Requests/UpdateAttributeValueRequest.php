<?php

namespace App\Modules\Catalog\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAttributeValueRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('catalog.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'value_en' => ['sometimes', 'string', 'max:255', Rule::unique('attribute_values', 'value_en')
                ->where('attribute_id', $this->route('attribute')->id)->ignore($this->route('value'))],
            'value_bn' => ['sometimes', 'string', 'max:255'],
            'swatch_hex' => ['sometimes', 'nullable', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
        ];
    }
}
