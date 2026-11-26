<?php

namespace App\Modules\Cart\Http\Requests;

class ApplyCouponRequest extends CartRequest
{
    public function rules(): array
    {
        return ['code' => ['required', 'string', 'max:40']];
    }
}
