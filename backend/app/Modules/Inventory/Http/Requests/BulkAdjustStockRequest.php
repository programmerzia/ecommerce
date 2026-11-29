<?php

namespace App\Modules\Inventory\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** POST /admin/inventory/bulk-adjust: `items` of `{variant_id, quantity, reason}`, `quantity` a signed change (never 0). */
class BulkAdjustStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('inventory.adjust');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:200'],
            'items.*.variant_id' => ['required', 'integer', 'min:1', 'distinct'],
            'items.*.quantity' => ['required', 'integer', 'between:-1000000,1000000', 'not_in:0'],
            'items.*.reason' => ['required', 'string', 'min:3', 'max:500'],
        ];
    }
}
