<?php

namespace App\Modules\Promotions\Http\Requests;

use App\Modules\Promotions\Models\Coupon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateCouponRequest extends FormRequest
{
    use CouponFields;

    public function authorize(): bool
    {
        return $this->user()->can('coupons.manage');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->fieldRules(creating: false, ignoreId: $this->coupon()->id);
    }

    public function after(): array
    {
        $c = $this->coupon();

        return [fn (Validator $v) => $this->checkConsistency($v, [
            'type' => $c->type->value,
            'value' => $c->value?->poisha,
            'value_bps' => $c->value_bps,
            'starts_at' => $c->starts_at?->toIso8601String(),
            'ends_at' => $c->ends_at?->toIso8601String(),
            'used_count' => $c->used_count,
        ])];
    }

    private function coupon(): Coupon
    {
        return $this->route('coupon');
    }
}
