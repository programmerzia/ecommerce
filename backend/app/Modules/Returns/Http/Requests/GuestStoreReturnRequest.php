<?php

namespace App\Modules\Returns\Http\Requests;

/**
 * POST /orders/returns: a guest asks for a return with the order tracking proof (order number and the phone the
 * order was placed with). Guests cannot upload photos (uploads need an account), so `images` is refused.
 */
class GuestStoreReturnRequest extends StoreReturnRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'order_number' => ['required', 'string', 'max:40'],
            'phone' => ['required', 'string', 'max:40'],
            ...parent::rules(),
        ];
    }
}
