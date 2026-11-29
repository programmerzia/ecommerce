<?php

namespace App\Modules\Orders\Http\Requests;

use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Payments\Contracts\PaymentStatus;
use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListAdminOrdersRequest extends FormRequest
{
    /** Public sort key => column. */
    public const SORTS = ['placed_at' => 'placed_at', 'order_number' => 'order_number', 'grand_total' => 'grand_total', 'status' => 'status', 'customer_name' => 'customer_name'];

    public function authorize(): bool
    {
        return $this->user()->can('orders.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'status' => ['sometimes', 'string', Rule::enum(OrderStatus::class)],
            'payment_method' => ['sometimes', 'string', 'max:20'],
            'payment_status' => ['sometimes', 'string', Rule::enum(PaymentStatus::class)],
            'zone' => ['sometimes', 'string', 'max:30'],
            'date_from' => ['sometimes', 'date_format:Y-m-d'],
            'date_to' => ['sometimes', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'q' => ['sometimes', 'nullable', 'string', 'max:100'],
            'needs_review' => ['sometimes', 'boolean'],
            'district_id' => ['sometimes', 'integer', 'min:1'],
            'courier' => ['sometimes', 'string', 'max:30'],
            'has_shipment' => ['sometimes', 'boolean'],
            'coupon_code' => ['sometimes', 'string', 'max:40'],
            'min_total' => ['sometimes', 'integer', 'min:0', 'max:99999999999'],
            'max_total' => ['sometimes', 'integer', 'min:0', 'max:99999999999', Rule::when($this->filled('min_total'), 'gte:min_total')],
            'sort' => Sorting::rule(self::SORTS),
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1'],
        ];
    }
}
