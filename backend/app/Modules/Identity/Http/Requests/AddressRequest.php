<?php

namespace App\Modules\Identity\Http\Requests;

use App\Modules\Identity\Models\CustomerAddress;
use App\Platform\Support\BdPhone;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Create and replace: the same full body. The location ids are checked against Geo in the Action. */
class AddressRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'label' => ['required', 'string', Rule::in(CustomerAddress::LABELS)],
            'recipient_name' => ['required', 'string', 'max:150'],
            'phone' => ['required', 'string', function (string $attribute, mixed $value, Closure $fail) {
                if (! BdPhone::isValid((string) $value)) {
                    $fail(__('Enter a valid Bangladeshi mobile number, e.g. 01712345678.'));
                }
            }],
            'division_id' => ['required', 'integer', 'min:1'],
            'district_id' => ['required', 'integer', 'min:1'],
            'upazila_id' => ['required', 'integer', 'min:1'],
            'address_line' => ['required', 'string', 'min:5', 'max:500'],
            'landmark' => ['nullable', 'string', 'max:255'],
            'is_default' => ['sometimes', 'boolean'],
        ];
    }

    /** @return array<string, mixed> validated, with the phone in its canonical form */
    public function addressData(): array
    {
        $data = $this->validated();
        $data['phone'] = BdPhone::normalize($data['phone']);

        return $data;
    }
}
