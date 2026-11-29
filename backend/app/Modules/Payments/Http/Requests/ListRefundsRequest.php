<?php

namespace App\Modules\Payments\Http\Requests;

use App\Modules\Payments\Contracts\RefundStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** GET /admin/refunds filters. */
class ListRefundsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // the route names payments.view
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'status' => ['sometimes', Rule::enum(RefundStatus::class)],
            'method' => ['sometimes', 'string', 'max:20'],
            'q' => ['sometimes', 'string', 'max:100'],
            'date_from' => ['sometimes', 'date_format:Y-m-d'],
            'date_to' => ['sometimes', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
