<?php

namespace App\Modules\Orders\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /orders/track: the guest proof, an order number and the phone it was placed with. Only presence and size
 * are validated here: a wrongly formatted value gets the same generic NOT_FOUND as a wrong one.
 */
class TrackOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'order_number' => ['required', 'string', 'max:40'],
            'phone' => ['required', 'string', 'max:40'],
        ];
    }
}
