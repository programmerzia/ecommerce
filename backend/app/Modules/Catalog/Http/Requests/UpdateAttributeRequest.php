<?php

namespace App\Modules\Catalog\Http\Requests;

use App\Modules\Catalog\Models\Attribute;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Values are managed through /admin/attributes/{id}/values. */
class UpdateAttributeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('catalog.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'code' => ['sometimes', 'string', 'max:50', 'regex:/^[a-z][a-z0-9_]*$/', Rule::unique('attributes', 'code')->ignore($this->route('attribute'))],
            'name_en' => ['sometimes', 'string', 'max:255'],
            'name_bn' => ['sometimes', 'string', 'max:255'],
            'display_type' => ['sometimes', Rule::in(Attribute::DISPLAY_TYPES)],
        ];
    }
}
