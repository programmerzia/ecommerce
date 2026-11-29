<?php

namespace App\Modules\Engagement\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/** Used for both a reply and an internal note: the endpoint decides which. */
class StaffReplyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('support.reply');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['body' => ['required', 'string', 'min:2', 'max:5000']];
    }
}
