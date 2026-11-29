<?php

namespace App\Modules\Returns\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** POST /admin/returns/{id}/approve and /cancel: an optional note. */
class ReturnNoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // the route names returns.manage
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['note' => ['nullable', 'string', 'max:500']];
    }
}
