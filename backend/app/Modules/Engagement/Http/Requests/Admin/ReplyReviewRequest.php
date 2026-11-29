<?php

namespace App\Modules\Engagement\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class ReplyReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('reviews.moderate');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'reply_en' => ['nullable', 'required_without:reply_bn', 'string', 'max:2000'],
            'reply_bn' => ['nullable', 'required_without:reply_en', 'string', 'max:2000'],
        ];
    }
}
