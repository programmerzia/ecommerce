<?php

namespace App\Modules\Checkout\Http\Requests;

use App\Platform\Support\BdPhone;
use Illuminate\Foundation\Http\FormRequest;

/** Base of the checkout requests: open to guests (X-Guest-Token) and customers (Bearer); the cart owner decides. */
abstract class CheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** The signed-in customer's id; null for a guest. An invalid Bearer token is refused by the Cart contract (401). */
    public function customerId(): ?int
    {
        return $this->bearerToken() !== null ? $this->user('customer')?->getAuthIdentifier() : null;
    }

    /** The signed-in customer's phone, normalised (`8801XXXXXXXXX`); null for a guest. For the coupon's per-customer rules. */
    public function customerPhone(): ?string
    {
        $phone = $this->customer()?->phone;

        return $phone === null ? null : BdPhone::normalize((string) $phone);
    }

    protected function customer(): mixed
    {
        return $this->bearerToken() !== null ? $this->user('customer') : null;
    }

    /** @return list<string> */
    protected function paymentMethodCodes(): array
    {
        return array_keys((array) config('payments.methods'));
    }
}
