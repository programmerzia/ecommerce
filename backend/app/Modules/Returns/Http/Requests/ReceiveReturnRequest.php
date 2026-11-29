<?php

namespace App\Modules\Returns\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * POST /admin/returns/{id}/receive: per return item, how many units came back resellable and how many damaged.
 * A return item left out received nothing. At least one unit in total.
 */
class ReceiveReturnRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // the route names returns.manage
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1'],
            'items.*.id' => ['required', 'integer', 'distinct'],
            'items.*.resellable_quantity' => ['required', 'integer', 'min:0', 'max:1000'],
            'items.*.damaged_quantity' => ['required', 'integer', 'min:0', 'max:1000'],
            'note' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $v) {
            $total = 0;
            foreach ((array) $this->input('items', []) as $item) {
                $total += (int) ($item['resellable_quantity'] ?? 0) + (int) ($item['damaged_quantity'] ?? 0);
            }
            if ($total < 1) {
                $v->errors()->add('items', __('Record at least one received unit, or cancel the return.'));
            }
        }];
    }

    /** @return array<int, array{resellable_quantity: int, damaged_quantity: int}> return item id => units */
    public function counts(): array
    {
        $out = [];
        foreach ($this->validated('items') as $item) {
            $out[(int) $item['id']] = ['resellable_quantity' => (int) $item['resellable_quantity'], 'damaged_quantity' => (int) $item['damaged_quantity']];
        }

        return $out;
    }
}
