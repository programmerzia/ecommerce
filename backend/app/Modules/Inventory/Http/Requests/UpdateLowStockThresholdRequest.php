<?php

namespace App\Modules\Inventory\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateLowStockThresholdRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('inventory.adjust');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // null clears the variant's own threshold.
            'low_stock_threshold' => ['present', 'nullable', 'integer', 'min:0', 'max:1000000'],
        ];
    }
}
