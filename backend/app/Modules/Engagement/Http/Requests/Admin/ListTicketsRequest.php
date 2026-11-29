<?php

namespace App\Modules\Engagement\Http\Requests\Admin;

use App\Modules\Engagement\Enums\TicketCategory;
use App\Modules\Engagement\Enums\TicketStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListTicketsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('support.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'status' => ['sometimes', Rule::enum(TicketStatus::class)],
            'category' => ['sometimes', Rule::enum(TicketCategory::class)],
            'assignee' => ['sometimes', 'string', 'regex:/^(\d+|none)$/'],   // a staff id, or `none` for unassigned
            'q' => ['sometimes', 'string', 'max:100'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
