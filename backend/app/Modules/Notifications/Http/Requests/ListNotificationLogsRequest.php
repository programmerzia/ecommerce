<?php

namespace App\Modules\Notifications\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ListNotificationLogsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('notifications.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'status' => ['sometimes', 'in:queued,sent,failed'],
            'event' => ['sometimes', 'string', 'max:60'],
            'channel' => ['sometimes', 'string', 'max:10'],
            'recipient' => ['sometimes', 'string', 'max:20'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
