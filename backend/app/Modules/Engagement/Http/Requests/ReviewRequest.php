<?php

namespace App\Modules\Engagement\Http\Requests;

use App\Modules\Engagement\Support\ReviewImages;
use Illuminate\Foundation\Http\FormRequest;

/** Submit and edit share one body. `image_ids` are upload ids (purpose `review`); on edit, leaving it out keeps the photos. */
class ReviewRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'rating' => ['required', 'integer', 'between:1,5'],
            'title' => ['nullable', 'string', 'max:150'],
            'body' => ['required', 'string', 'min:3', 'max:2000'],
            'image_ids' => ['sometimes', 'array', 'max:'.ReviewImages::MAX],
            'image_ids.*' => ['string', 'size:26'],
        ];
    }
}
