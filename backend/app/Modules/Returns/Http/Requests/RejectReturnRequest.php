<?php

namespace App\Modules\Returns\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** POST /admin/returns/{id}/reject: the reason is required and shown to the customer. */
class RejectReturnRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // the route names returns.manage
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'min:3', 'max:500']];
    }
}
