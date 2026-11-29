<?php

namespace App\Modules\Returns\Http\Requests;

use App\Modules\Returns\Contracts\ReturnStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** GET /admin/returns filters. */
class ListAdminReturnsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // the route names returns.view
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'status' => ['sometimes', Rule::enum(ReturnStatus::class)],
            'q' => ['sometimes', 'string', 'max:100'],
            'date_from' => ['sometimes', 'date_format:Y-m-d'],
            'date_to' => ['sometimes', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
