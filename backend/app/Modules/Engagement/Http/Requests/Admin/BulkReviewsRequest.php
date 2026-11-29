<?php

namespace App\Modules\Engagement\Http\Requests\Admin;

use App\Modules\Engagement\Actions\ModerateReview;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BulkReviewsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('reviews.moderate');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['string', 'size:26'],
            'action' => ['required', Rule::in(array_keys(ModerateReview::ACTIONS))],
        ];
    }
}
