<?php

namespace App\Modules\Shipping\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** POST /admin/shipments/bulk (SHP-10, reduced: status moves, not courier booking). */
class BulkShipmentsRequest extends FormRequest
{
    /** @var list<string> the target statuses that make sense for many parcels at once */
    public const ACTIONS = ['pickup-requested', 'picked-up', 'in-transit', 'out-for-delivery'];

    public function authorize(): bool
    {
        return $this->user()->can('shipments.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['required', 'string', 'ulid', 'distinct'],
            'action' => ['required', Rule::in(self::ACTIONS)],
            'note' => ['sometimes', 'nullable', 'string', 'max:500'],
        ];
    }
}
