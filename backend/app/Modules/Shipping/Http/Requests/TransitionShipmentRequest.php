<?php

namespace App\Modules\Shipping\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** POST /admin/shipments/{id}/{picked-up|in-transit|...}: an optional internal note kept on the tracking event. */
class TransitionShipmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('shipments.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['note' => ['sometimes', 'nullable', 'string', 'max:500']];
    }
}
