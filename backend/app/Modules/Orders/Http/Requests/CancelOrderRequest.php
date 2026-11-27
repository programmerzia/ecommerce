<?php

namespace App\Modules\Orders\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** POST /orders/{id}/cancel (customer) and POST /admin/orders/{id}/cancel (staff): a reason is required. */
class CancelOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Staff routes name `orders.cancel` on the route; the customer route is behind auth:customer.
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'min:3', 'max:500']];
    }
}
