<?php

namespace App\Modules\Shipping\Http\Requests;

use App\Modules\Shipping\Couriers\ManualCourier;
use App\Modules\Shipping\Support\CourierRegistry;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** POST /admin/orders/{id}/shipments (SHP-11): what staff copied from the courier's panel. */
class CreateShipmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('shipments.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'courier' => ['sometimes', 'string', Rule::in(app(CourierRegistry::class)->available())],
            'courier_name' => ['required', 'string', 'min:2', 'max:100'],
            'consignment_id' => ['required', 'string', 'min:1', 'max:100'],
            'tracking_url' => ['sometimes', 'nullable', 'url:http,https', 'max:500'],
            'cod_amount' => ['sometimes', 'nullable', 'array'],
            'cod_amount.amount' => ['required_with:cod_amount', 'integer', 'min:0'],
            'cod_amount.currency' => ['required_with:cod_amount', 'string', Rule::in(['BDT'])],
            'weight_grams' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100000'],
            'note' => ['sometimes', 'nullable', 'string', 'max:500'],
        ];
    }

    /** @return array{courier: string, courier_name: string, consignment_id: string, tracking_url: ?string, cod_amount: ?int, weight_grams: ?int, note: ?string} */
    public function payload(): array
    {
        $v = $this->validated();

        return [
            'courier' => $v['courier'] ?? ManualCourier::CODE,
            'courier_name' => $v['courier_name'],
            'consignment_id' => $v['consignment_id'],
            'tracking_url' => $v['tracking_url'] ?? null,
            'cod_amount' => isset($v['cod_amount']['amount']) ? (int) $v['cod_amount']['amount'] : null,
            'weight_grams' => isset($v['weight_grams']) ? (int) $v['weight_grams'] : null,
            'note' => $v['note'] ?? null,
        ];
    }
}
