<?php

namespace App\Modules\Engagement\Http\Requests;

use App\Platform\Support\BdPhone;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class LookupTicketRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'number' => ['required', 'string', 'max:20'],
            'phone' => ['required', 'string', function (string $attribute, mixed $value, Closure $fail) {
                if (! BdPhone::isValid((string) $value)) {
                    $fail(__('Enter a valid Bangladeshi mobile number, e.g. 01712345678.'));
                }
            }],
        ];
    }
}
