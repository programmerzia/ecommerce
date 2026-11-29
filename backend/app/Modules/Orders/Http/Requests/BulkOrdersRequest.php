<?php

namespace App\Modules\Orders\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** POST /admin/orders/bulk: confirm and process need `orders.manage`, cancel needs `orders.cancel`. */
class BulkOrdersRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can($this->input('action') === 'cancel' ? 'orders.cancel' : 'orders.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['required', 'string', 'ulid', 'distinct'],
            'action' => ['required', Rule::in(['confirm', 'process', 'cancel'])],
            'note' => ['sometimes', 'nullable', 'string', 'max:500'],
            'reason' => ['required_if:action,cancel', 'nullable', 'string', 'min:3', 'max:500'],
        ];
    }
}
