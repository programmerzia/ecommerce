<?php

namespace App\Modules\Identity\Http\Requests;

class VerifyOtpRequest extends SendOtpRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return parent::rules() + [
            'code' => ['required', 'string', 'digits:'.config('platform.otp.length')],
            'device_name' => ['sometimes', 'string', 'max:100'],
            'name' => ['sometimes', 'nullable', 'string', 'max:120'],
        ];
    }
}
