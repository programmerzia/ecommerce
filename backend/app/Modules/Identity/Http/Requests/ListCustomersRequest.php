<?php

namespace App\Modules\Identity\Http\Requests;

use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListCustomersRequest extends FormRequest
{
    public const SORTS = ['created_at', 'name', 'last_login_at', 'phone'];

    public function authorize(): bool
    {
        return $this->user()->can('customers.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['sometimes', 'string', 'max:100'],
            'status' => ['sometimes', Rule::in(['active', 'blocked'])],
            'sort' => Sorting::rule(self::SORTS),
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
