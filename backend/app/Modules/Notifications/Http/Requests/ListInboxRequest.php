<?php

namespace App\Modules\Notifications\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ListInboxRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // the route is auth:customer
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'unread' => ['sometimes', 'boolean'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:50'],
        ];
    }
}
