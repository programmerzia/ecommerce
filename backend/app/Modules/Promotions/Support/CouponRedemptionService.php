<?php

namespace App\Modules\Promotions\Support;

use App\Modules\Promotions\Contracts\CouponRedemptions;
use App\Modules\Promotions\Contracts\NewRedemption;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponRedemption;
use App\Platform\Http\ApiException;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;

/**
 * CouponRedemptions (PRM-03). Every counter change is one conditional UPDATE whose affected-row count decides;
 * nothing is read and then written back. Runs inside the caller's transaction (place-order, cancel).
 */
class CouponRedemptionService implements CouponRedemptions
{
    public function __construct(private CouponRules $rules) {}

    public function redeem(NewRedemption $r): void
    {
        $code = strtoupper(trim($r->couponCode));
        $now = now();

        $claimed = DB::table('coupons')->where('code', $code)->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', $now))
            ->where(fn ($q) => $q->whereNull('usage_limit')->orWhereColumn('used_count', '<', 'usage_limit'))
            ->update(['used_count' => DB::raw('used_count + 1'), 'updated_at' => $now]);

        // From here the coupon row is locked until the caller commits: redemptions of this coupon are serialised.
        $coupon = Coupon::query()->where('code', $code)->lockForUpdate()
            ->first(['id', 'code', 'type', 'is_active', 'usage_limit', 'used_count', 'usage_limit_per_customer', 'starts_at', 'ends_at']);

        if ($claimed !== 1) {
            // Say why with the same rules (and codes) the quote uses, judged on the row as it is now.
            $terms = $coupon === null ? null : new CouponTerms(
                code: $coupon->code, type: $coupon->type, isActive: $coupon->is_active, usageLimit: $coupon->usage_limit,
                usedCount: $coupon->used_count, startsAt: $coupon->starts_at, endsAt: $coupon->ends_at,
            );
            $result = $this->rules->evaluate($terms, [], Money::zero(), $now);
            if (! in_array($result->errorCode, ['COUPON_INVALID', 'COUPON_NOT_STARTED', 'COUPON_EXPIRED', 'COUPON_USAGE_LIMIT'], true)) {
                // The row changed between the UPDATE and this read (a use given back): the claim lost the race all the same.
                throw new ApiException('COUPON_USAGE_LIMIT', __('This coupon has been fully used.'), 422);
            }
            throw new ApiException($result->errorCode, $result->message, 422, $result->details ?: null);
        }

        if ($coupon->usage_limit_per_customer !== null
            && CouponDiscountCalculator::ownUses($coupon->id, $r->customerId, $r->phone, lock: true) >= $coupon->usage_limit_per_customer) {
            throw new ApiException('COUPON_CUSTOMER_LIMIT', __('You have already used this coupon the maximum number of times.'), 422, [
                'usage_limit_per_customer' => $coupon->usage_limit_per_customer,
            ]);
        }

        CouponRedemption::query()->create([
            'coupon_id' => $coupon->id,
            'order_id' => $r->orderId,
            'customer_id' => $r->customerId,
            'phone' => $r->phone,
            'discount_amount' => $r->discountAmount,
            'delivery_discount' => $r->deliveryDiscount,
        ]);
    }

    public function release(int $orderId): bool
    {
        return DB::transaction(function () use ($orderId) {
            $redemption = CouponRedemption::query()->where('order_id', $orderId)->first(['id', 'coupon_id']);
            if ($redemption === null) {
                return false;
            }

            // The claim: only the call that flips released_at gives the use back.
            $claimed = CouponRedemption::query()->whereKey($redemption->id)->whereNull('released_at')->update(['released_at' => now()]);
            if ($claimed !== 1) {
                return false;
            }

            DB::table('coupons')->where('id', $redemption->coupon_id)->where('used_count', '>', 0)
                ->update(['used_count' => DB::raw('used_count - 1'), 'updated_at' => now()]);

            return true;
        });
    }
}
