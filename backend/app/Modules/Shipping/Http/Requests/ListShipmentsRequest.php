<?php

namespace App\Modules\Shipping\Http\Requests;

use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** GET /admin/shipments. */
class ListShipmentsRequest extends FormRequest
{
    /** Public sort key => column. */
    public const SORTS = ['booked_at' => 'shipments.booked_at', 'status' => 'shipments.status', 'cod_amount' => 'shipments.cod_amount', 'delivered_at' => 'shipments.delivered_at', 'consignment_id' => 'shipments.consignment_id'];

    public function authorize(): bool
    {
        return $this->user()->can('shipments.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'status' => ['sometimes', Rule::enum(ShipmentStatus::class)],
            'courier' => ['sometimes', 'string', 'max:30'],
            'zone' => ['sometimes', 'string', 'max:30'],
            'date_from' => ['sometimes', 'date_format:Y-m-d'],
            'date_to' => ['sometimes', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'q' => ['sometimes', 'nullable', 'string', 'max:100'],
            'cod_unsettled' => ['sometimes', 'boolean'],
            'sort' => Sorting::rule(self::SORTS),
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
