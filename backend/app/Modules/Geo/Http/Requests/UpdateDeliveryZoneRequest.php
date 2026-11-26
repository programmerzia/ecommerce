<?php

namespace App\Modules\Geo\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateDeliveryZoneRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('delivery-zones.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // Money always arrives as an integer number of poisha.
            'base_fee' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'eta_min_days' => ['sometimes', 'integer', 'min:0', 'max:30'],
            'eta_max_days' => ['sometimes', 'integer', 'min:0', 'max:60', 'gte:eta_min_days'],
            'cod_available' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
