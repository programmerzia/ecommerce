<?php

namespace App\Modules\Notifications\Http\Requests;

use App\Platform\Support\BdPhone;
use Illuminate\Foundation\Http\FormRequest;

class TestSmsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('sms.configure');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'phone' => ['required', 'string', fn ($attr, $value, $fail) => BdPhone::isValid($value) ?: $fail(__('Enter a valid Bangladeshi mobile number.'))],
            'message' => ['sometimes', 'nullable', 'string', 'max:320'],
        ];
    }

    public function phone(): string
    {
        return (string) BdPhone::normalize($this->validated('phone'));
    }
}
