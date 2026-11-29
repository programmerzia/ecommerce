<?php

namespace App\Modules\Engagement\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/** No body: the permission is the whole check. Used by approve, reject and hide. */
class ModerateReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('reviews.moderate');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [];
    }
}
