<?php

namespace App\Modules\Identity\Http\Requests;

use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;

class ListStaffRequest extends FormRequest
{
    public const SORTS = ['name', 'email', 'created_at', 'last_login_at'];

    public function authorize(): bool
    {
        return $this->user()->can('staff.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['sometimes', 'string', 'max:100'],
            'role' => ['sometimes', 'string', 'max:50'],
            'is_active' => ['sometimes', 'boolean'],
            'sort' => Sorting::rule(self::SORTS),
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
