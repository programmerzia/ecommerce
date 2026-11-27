<?php

namespace App\Modules\Checkout\Http\Requests;

class PaymentMethodsRequest extends CheckoutRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['upazila_id' => ['required', 'integer', 'min:1']];
    }
}
