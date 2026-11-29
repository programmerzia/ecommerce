<?php

namespace App\Modules\Engagement\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListProductReviewsRequest extends FormRequest
{
    public const SORTS = ['newest', 'highest', 'lowest'];

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'sort' => ['sometimes', Rule::in(self::SORTS)],
            'rating' => ['sometimes', 'integer', 'between:1,5'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:50'],
        ];
    }
}
