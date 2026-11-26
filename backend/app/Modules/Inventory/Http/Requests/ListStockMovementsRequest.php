<?php

namespace App\Modules\Inventory\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ListStockMovementsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('inventory.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [];
    }
}
