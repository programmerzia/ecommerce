<?php

namespace App\Modules\Identity\Http\Requests;

use App\Platform\Support\BdPhone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UpdateStaffRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('staff.manage');
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('phone')) && $this->input('phone') !== '') {
            $this->merge(['phone' => BdPhone::normalize($this->input('phone')) ?? $this->input('phone')]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:120'],
            'email' => ['sometimes', 'email:rfc', 'max:255', Rule::unique('staff', 'email')->ignore($this->route('staff'))],
            'phone' => ['sometimes', 'nullable', 'string', 'regex:/^8801[3-9]\d{8}$/'],
            'password' => ['sometimes', 'string', Password::min(10)->max(128)],
        ];
    }
}
