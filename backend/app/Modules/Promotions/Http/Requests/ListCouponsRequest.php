<?php

namespace App\Modules\Promotions\Http\Requests;

use App\Modules\Promotions\Enums\CouponStatus;
use App\Modules\Promotions\Enums\CouponType;
use App\Platform\Http\Sorting;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListCouponsRequest extends FormRequest
{
    public const SORTS = ['created_at', 'code', 'used_count', 'starts_at', 'ends_at', 'name_en'];

    public function authorize(): bool
    {
        return $this->user()->can('coupons.view');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['sometimes', 'string', 'max:100'],
            'type' => ['sometimes', Rule::enum(CouponType::class)],
            'status' => ['sometimes', Rule::enum(CouponStatus::class)],
            'is_public' => ['sometimes', 'boolean'],
            'sort' => Sorting::rule(self::SORTS),
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
