<?php

namespace App\Modules\Inventory\Http\Requests;

use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;

class ListInventoryRequest extends FormRequest
{
    /** Public sort key => column or expression (the counters are unsigned, so `available` casts before it subtracts). */
    public const SORTS = [
        'variant_id' => 'variant_id', 'on_hand' => 'on_hand', 'reserved' => 'reserved',
        'available' => 'CAST(on_hand AS SIGNED) - CAST(reserved AS SIGNED)', 'low_stock_threshold' => 'low_stock_threshold',
    ];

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
            'sort' => Sorting::rule(self::SORTS),
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer'],   // clamped to 1..100 by Pagination
        ];
    }
}
