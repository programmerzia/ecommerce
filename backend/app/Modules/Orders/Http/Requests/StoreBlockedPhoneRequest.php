<?php

namespace App\Modules\Orders\Http\Requests;

use App\Platform\Support\BdPhone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreBlockedPhoneRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('orders.manage');
    }

    /** Any Bangladeshi spelling (01711-223344, +8801711223344) is stored canonically. */
    protected function prepareForValidation(): void
    {
        $normalised = BdPhone::normalize((string) $this->input('phone'));
        if ($normalised !== null) {
            $this->merge(['phone' => $normalised]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'phone' => ['required', 'string', 'regex:/^8801[3-9]\d{8}$/', Rule::unique('blocked_phones', 'phone')],
            'reason' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return ['phone.regex' => __('Enter a valid Bangladeshi mobile number, e.g. 01712345678.')];
    }
}
