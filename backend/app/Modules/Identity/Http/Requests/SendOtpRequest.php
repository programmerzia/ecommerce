<?php

namespace App\Modules\Identity\Http\Requests;

use App\Platform\Support\BdPhone;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class SendOtpRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'phone' => ['required', 'string', function (string $attribute, mixed $value, Closure $fail) {
                if (! BdPhone::isValid((string) $value)) {
                    $fail(__('Enter a valid Bangladeshi mobile number, e.g. 01712345678.'));
                }
            }],
        ];
    }

    /** The canonical 8801XXXXXXXXX form. Call only after validation. */
    public function phone(): string
    {
        return BdPhone::normalize($this->validated('phone'));
    }
}
