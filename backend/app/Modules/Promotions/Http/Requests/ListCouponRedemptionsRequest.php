<?php

namespace App\Modules\Promotions\Http\Requests;

use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** GET /admin/coupons/{coupon}/redemptions. */
class ListCouponRedemptionsRequest extends FormRequest
{
    public const SORTS = ['created_at', 'discount_amount'];

    public function authorize(): bool
    {
        return $this->user()->can('coupons.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'state' => ['sometimes', Rule::in(['active', 'released'])],
            'sort' => Sorting::rule(self::SORTS),
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
