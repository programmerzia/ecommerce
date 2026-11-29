<?php

namespace App\Modules\Engagement\Http\Requests\Admin;

use App\Modules\Engagement\Enums\TicketPriority;
use App\Modules\Engagement\Enums\TicketStatus;
use App\Modules\Identity\Contracts\StaffDirectory;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('support.reply');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'assigned_to' => ['sometimes', 'nullable', 'integer', function (string $attribute, mixed $value, Closure $fail) {
                if ($value !== null && app(StaffDirectory::class)->names([(int) $value]) === []) {
                    $fail(__('The selected staff member does not exist.'));
                }
            }],
            'status' => ['sometimes', Rule::enum(TicketStatus::class)],
            'priority' => ['sometimes', Rule::enum(TicketPriority::class)],
        ];
    }
}
