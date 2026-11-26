<?php

namespace App\Modules\Cart\Http\Requests;

class UpdateCartItemRequest extends CartRequest
{
    public function rules(): array
    {
        return ['quantity' => ['required', 'integer', 'min:1']];
    }
}
