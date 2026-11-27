<?php

namespace App\Modules\Checkout\Http\Requests;

use Illuminate\Validation\Rule;

class CalculateQuoteRequest extends CheckoutRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'upazila_id' => ['required', 'integer', 'min:1'],
            'payment_method' => ['required', 'string', Rule::in($this->paymentMethodCodes())],
        ];
    }
}
