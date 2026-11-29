<?php

namespace App\Modules\Engagement\Http\Requests;

use App\Modules\Engagement\Enums\TicketCategory;
use App\Modules\Engagement\Support\TicketAttachments;
use App\Platform\Support\BdPhone;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Works signed in or as a guest; a guest must say who they are, and cannot attach files (uploads need an account). */
class CreateTicketRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $guest = $this->user('customer') === null;

        return [
            'subject' => ['required', 'string', 'min:3', 'max:200'],
            'category' => ['required', Rule::enum(TicketCategory::class)],
            'message' => ['required', 'string', 'min:5', 'max:5000'],
            'order_public_id' => ['nullable', 'string', 'size:26'],
            'name' => [$guest ? 'required' : 'nullable', 'string', 'max:150'],
            'phone' => [$guest ? 'required' : 'nullable', 'string', function (string $attribute, mixed $value, Closure $fail) {
                if (! BdPhone::isValid((string) $value)) {
                    $fail(__('Enter a valid Bangladeshi mobile number, e.g. 01712345678.'));
                }
            }],
            'attachments' => [$guest ? 'prohibited' : 'sometimes', 'array', 'max:'.TicketAttachments::MAX],
            'attachments.*' => ['string', 'size:26'],
        ];
    }
}
