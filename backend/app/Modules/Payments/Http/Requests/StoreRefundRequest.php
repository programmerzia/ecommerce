<?php

namespace App\Modules\Payments\Http\Requests;

use App\Modules\Payments\Contracts\RefundRequest;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * POST /admin/payments/{id}/refunds. `amount` in poisha. A manual method needs the transaction reference unless the money was handed over in cash.
 */
class StoreRefundRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // the route names payments.refund
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'amount' => ['required', 'integer', 'min:1', 'max:9999999999'],
            'method' => ['required', 'string', Rule::in([RefundRequest::METHOD_ORIGINAL, ...RefundRequest::MANUAL_METHODS])],
            'reference' => ['nullable', 'string', 'max:100', Rule::requiredIf(fn () => in_array($this->input('method'), ['bkash', 'nagad', 'bank'], true))],
            'note' => ['nullable', 'string', 'max:500'],
        ];
    }
}
