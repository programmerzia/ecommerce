<?php

namespace App\Modules\Orders\Http\Requests;

use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;

class ListBlockedPhonesRequest extends FormRequest
{
    public const SORTS = ['created_at', 'phone'];

    public function authorize(): bool
    {
        return $this->user()->can('orders.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['sometimes', 'string', 'max:100'],
            'sort' => Sorting::rule(self::SORTS),
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
