<?php

namespace App\Modules\Geo\Http\Requests;

use App\Modules\Geo\Models\DeliveryZone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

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
            'eta_max_days' => ['sometimes', 'integer', 'min:0', 'max:60', Rule::when($this->has('eta_min_days'), 'gte:eta_min_days')],
            'cod_available' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /** A PATCH may send only one end of the estimate: judge the range as it will be after the write. */
    public function after(): array
    {
        return [function (Validator $v) {
            /** @var DeliveryZone|null $zone */
            $zone = $this->route('zone');
            if ($zone === null || $v->errors()->isNotEmpty()) {
                return;
            }
            $min = $this->integer('eta_min_days', $zone->eta_min_days);
            $max = $this->integer('eta_max_days', $zone->eta_max_days);
            if ($max < $min) {
                $v->errors()->add($this->has('eta_min_days') ? 'eta_min_days' : 'eta_max_days', __('The longest estimate cannot be shorter than the shortest.'));
            }
        }];
    }
}
