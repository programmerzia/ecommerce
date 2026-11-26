<?php

namespace App\Modules\Catalog\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBrandRequest extends FormRequest
{
    /** Who may call this endpoint. A false here becomes a 403 FORBIDDEN response. */
    public function authorize(): bool
    {
        return $this->user()->can('catalog.manage');
    }

    /**
     * Validation. Only fields listed here reach the Action ($request->validated()).
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'slug' => ['required', 'string', 'max:255', 'alpha_dash:ascii', 'unique:brands,slug'],
            'name_en' => ['required', 'string', 'max:255'],
            'name_bn' => ['required', 'string', 'max:255'],
            'logo_path' => ['nullable', 'string', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
            // Money arrives as integer poisha: 'price' => ['required', 'integer', 'min:0'],
        ];
    }
}
