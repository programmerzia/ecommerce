<?php

namespace App\Modules\Orders\Http\Requests;

/** POST /admin/orders/{id}/cancel. */
class AdminCancelOrderRequest extends CancelOrderRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('orders.cancel');
    }
}
