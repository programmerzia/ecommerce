<?php

namespace App\Modules\Promotions\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreCouponRequest extends FormRequest
{
    use CouponFields;

    public function authorize(): bool
    {
        return $this->user()->can('coupons.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->fieldRules(creating: true);
    }

    public function after(): array
    {
        return [fn (Validator $v) => $this->checkConsistency($v, [])];
    }
}
