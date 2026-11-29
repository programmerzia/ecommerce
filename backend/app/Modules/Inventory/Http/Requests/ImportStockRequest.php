<?php

namespace App\Modules\Inventory\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** POST /admin/inventory/import (multipart): a CSV with `sku,quantity`; `mode` set (the count) or add (a change). */
class ImportStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('inventory.adjust');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:2048'],
            'mode' => ['required', Rule::in(['set', 'add'])],
            'dry_run' => ['sometimes', 'boolean'],
        ];
    }
}
