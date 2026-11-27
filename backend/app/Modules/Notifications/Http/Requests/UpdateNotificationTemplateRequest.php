<?php

namespace App\Modules\Notifications\Http\Requests;

use App\Modules\Notifications\Models\NotificationTemplate;
use App\Modules\Notifications\Support\NotificationEvents;
use App\Modules\Notifications\Support\TemplateRenderer;
use Illuminate\Foundation\Http\FormRequest;

class UpdateNotificationTemplateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('notifications.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        /** @var NotificationTemplate $template */
        $template = $this->route('template');
        $allowed = NotificationEvents::allowed($template->event);

        $placeholders = function (string $attribute, mixed $value, \Closure $fail) use ($allowed) {
            $unknown = array_diff(TemplateRenderer::placeholdersIn((string) $value), $allowed);
            if ($unknown !== []) {
                $fail(__('Unknown placeholder :names. Allowed: :allowed.', ['names' => '{'.implode('}, {', $unknown).'}', 'allowed' => '{'.implode('}, {', $allowed).'}']));
            }
        };

        return [
            'body_en' => ['sometimes', 'string', 'min:1', 'max:320', $placeholders],
            'body_bn' => ['sometimes', 'string', 'min:1', 'max:320', $placeholders],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
