<?php

namespace App\Modules\Notifications\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ResendNotificationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('notifications.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [];
    }
}
