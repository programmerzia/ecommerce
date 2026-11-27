<?php

namespace App\Modules\Orders\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** POST /orders/cancel: a guest cancels with the order number and phone (the tracking proof) and a reason. */
class GuestCancelOrderRequest extends FormRequest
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
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ];
    }
}
