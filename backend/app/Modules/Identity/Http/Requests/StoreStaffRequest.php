<?php

namespace App\Modules\Identity\Http\Requests;

use App\Platform\Support\BdPhone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class StoreStaffRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Giving roles at creation is a role change: it also needs roles.manage.
        return $this->user()->can('staff.manage') && (empty($this->input('roles')) || $this->user()->can('roles.manage'));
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
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email:rfc', 'max:255', Rule::unique('staff', 'email')],
            'phone' => ['nullable', 'string', 'regex:/^8801[3-9]\d{8}$/'],
            'password' => ['required', 'string', Password::min(10)->max(128)],
            'roles' => ['sometimes', 'array', 'max:10'],
            'roles.*' => ['string', Rule::exists('roles', 'name')->where('guard_name', 'staff')],
        ];
    }
}
