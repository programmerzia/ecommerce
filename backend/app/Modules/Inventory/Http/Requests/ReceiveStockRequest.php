<?php

namespace App\Modules\Inventory\Http\Requests;

use App\Modules\Inventory\Contracts\RestockReason;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReceiveStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('inventory.adjust');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
            // A return is restocked by the Returns module, not by hand.
            'reason' => ['required', Rule::in([RestockReason::Purchase->value, RestockReason::Opening->value])],
            'note' => ['sometimes', 'nullable', 'string', 'max:500'],
        ];
    }
}
