<?php

namespace App\Modules\Promotions\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/** POST /admin/coupons/bulk-generate: the fields of a coupon, without `code`, plus `prefix` and `count` (at most 500). */
class BulkGenerateCouponsRequest extends FormRequest
{
    use CouponFields {
        prepareForValidation as private couponPrepare;
    }

    public function authorize(): bool
    {
        return $this->user()->can('coupons.manage');
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('prefix'))) {
            $this->merge(['prefix' => strtoupper(trim($this->input('prefix')))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $rules = $this->fieldRules(creating: true);
        unset($rules['code']);

        return $rules + [
            'prefix' => ['required', 'string', 'min:2', 'max:20', 'regex:/^[A-Z0-9_-]+$/'],
            'count' => ['required', 'integer', 'min:1', 'max:500'],
        ];
    }

    public function after(): array
    {
        return [fn (Validator $v) => $this->checkConsistency($v, [])];
    }
}
