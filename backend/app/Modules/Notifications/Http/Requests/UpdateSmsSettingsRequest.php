<?php

namespace App\Modules\Notifications\Http\Requests;

use App\Platform\Sms\SmsConfig;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateSmsSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('sms.configure');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'driver' => ['sometimes', Rule::in(SmsConfig::DRIVERS)],
            // The key travels to this URL, so it must be https.
            'base_url' => ['sometimes', 'nullable', 'url:https', 'max:255'],
            'sender_id' => ['sometimes', 'nullable', 'string', 'max:30'],
            'sid' => ['sometimes', 'nullable', 'string', 'max:60'],
            'api_token' => ['sometimes', 'nullable', 'string', 'max:500'],
            'clear_token' => ['sometimes', 'boolean'],
            'sending_enabled' => ['sometimes', 'boolean'],
            'daily_limit' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
        ];
    }

    /** @return list<callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator) {
            $current = SmsConfig::current();
            $driver = $this->input('driver', $current->driver);
            $baseUrl = $this->has('base_url') ? (string) $this->input('base_url') : $current->baseUrl;

            if ($driver === 'onecodesoft' && trim($baseUrl) === '') {
                $validator->errors()->add('base_url', __('The base URL is required for this provider.'));
            }
        }];
    }
}
