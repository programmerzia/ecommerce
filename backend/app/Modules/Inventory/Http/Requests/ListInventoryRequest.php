<?php

namespace App\Modules\Inventory\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ListInventoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('inventory.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['sometimes', 'nullable', 'string', 'max:100'],
            'low_stock' => ['sometimes', 'boolean'],
            'out_of_stock' => ['sometimes', 'boolean'],
        ];
    }
}
