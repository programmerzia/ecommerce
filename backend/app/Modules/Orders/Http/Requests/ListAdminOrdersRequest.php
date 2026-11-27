<?php

namespace App\Modules\Orders\Http\Requests;

use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Payments\Contracts\PaymentStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListAdminOrdersRequest extends FormRequest
{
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
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1'],
        ];
    }
}
