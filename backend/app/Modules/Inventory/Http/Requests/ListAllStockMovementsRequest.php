<?php

namespace App\Modules\Inventory\Http\Requests;

use App\Modules\Inventory\Enums\StockMovementType;
use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** GET /admin/stock-movements: the ledger across every variant. */
class ListAllStockMovementsRequest extends FormRequest
{
    public const SORTS = ['created_at', 'on_hand_delta', 'type'];

    public function authorize(): bool
    {
        return $this->user()->can('inventory.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'type' => ['sometimes', Rule::enum(StockMovementType::class)],
            'variant_id' => ['sometimes', 'integer', 'min:1'],
            'sku' => ['sometimes', 'string', 'max:64'],
            'staff_id' => ['sometimes', 'integer', 'min:1'],
            'date_from' => ['sometimes', 'date_format:Y-m-d'],
            'date_to' => ['sometimes', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'sort' => Sorting::rule(self::SORTS),
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
