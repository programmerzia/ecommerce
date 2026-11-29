<?php

namespace App\Modules\Engagement\Http\Requests\Admin;

use App\Modules\Engagement\Enums\ReviewStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListReviewsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('reviews.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'status' => ['sometimes', Rule::enum(ReviewStatus::class)],
            'rating' => ['sometimes', 'integer', 'between:1,5'],
            'product' => ['sometimes', 'integer', 'min:1'],
            'q' => ['sometimes', 'string', 'max:100'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
