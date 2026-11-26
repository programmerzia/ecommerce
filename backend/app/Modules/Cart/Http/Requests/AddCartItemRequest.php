<?php

namespace App\Modules\Cart\Http\Requests;

class AddCartItemRequest extends CartRequest
{
    public function rules(): array
    {
        return [
            'variant_id' => ['required', 'integer', 'min:1'],
            'quantity' => ['required', 'integer', 'min:1', 'max:'.config('cart.max_quantity_per_line')],
        ];
    }
}
