<?php

namespace App\Modules\Checkout\Http\Requests;

use App\Platform\Support\BdPhone;
use Closure;
use Illuminate\Validation\Rule;

/**
 * POST /checkout/place-order. Identifiers only (ADR-014): no price, no line, no status. The lines and the coupon
 * come from the cart. A signed-in customer may omit `customer.name` / `customer.phone` (taken from the account);
 * `address.recipient_name` / `address.phone` default to the customer's.
 */
class PlaceOrderRequest extends CheckoutRequest
{
    protected function prepareForValidation(): void
    {
        $customer = $this->customer();
        $given = (array) $this->input('customer', []);
        $name = $given['name'] ?? $customer?->name;
        $phone = $given['phone'] ?? ($customer ? BdPhone::local($customer->phone) : null);

        $address = (array) $this->input('address', []);
        $this->merge([
            'customer' => ['name' => $name, 'phone' => $phone] + $given,
            'address' => $address + ['recipient_name' => $name, 'phone' => $phone],
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $phone = function (string $attribute, mixed $value, Closure $fail) {
            if (! BdPhone::isValid((string) $value)) {
                $fail(__('Enter a valid Bangladeshi mobile number, e.g. 01712345678.'));
            }
        };

        return [
            'customer' => ['required', 'array'],
            'customer.name' => ['required', 'string', 'max:150'],
            'customer.phone' => ['required', 'string', $phone],
            'customer.email' => ['nullable', 'email', 'max:150'],
            'address' => ['required', 'array'],
            'address.upazila_id' => ['required', 'integer', 'min:1'],
            'address.address_line' => ['required', 'string', 'min:5', 'max:500'],
            'address.landmark' => ['nullable', 'string', 'max:255'],
            'address.recipient_name' => ['required', 'string', 'max:150'],
            'address.phone' => ['required', 'string', $phone],
            'payment_method' => ['required', 'string', Rule::in($this->paymentMethodCodes())],
            'expected_total' => ['required', 'array'],
            'expected_total.amount' => ['required', 'integer', 'min:0'],
            'expected_total.currency' => ['required', 'string', Rule::in(['BDT'])],
            'note' => ['nullable', 'string', 'max:500'],
            'channel' => ['sometimes', 'string', Rule::in(['web', 'android', 'ios'])],
            'create_account' => ['sometimes', 'boolean'],   // CHK-05; accepted and ignored for now
        ];
    }

    /** The validated input in the shape PlaceOrder expects. */
    public function payload(): array
    {
        $v = $this->validated();

        return [
            'customer' => [
                'name' => trim($v['customer']['name']),
                'phone' => BdPhone::normalize($v['customer']['phone']),
                'email' => $v['customer']['email'] ?? null,
            ],
            'address' => [
                'upazila_id' => (int) $v['address']['upazila_id'],
                'address_line' => trim($v['address']['address_line']),
                'landmark' => $v['address']['landmark'] ?? null,
                'recipient_name' => trim($v['address']['recipient_name']),
                'phone' => BdPhone::normalize($v['address']['phone']),
            ],
            'payment_method' => $v['payment_method'],
            'expected_total' => (int) $v['expected_total']['amount'],
            'note' => $v['note'] ?? null,
            'channel' => $v['channel'] ?? 'web',
        ];
    }
}
