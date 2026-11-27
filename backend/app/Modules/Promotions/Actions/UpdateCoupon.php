<?php

namespace App\Modules\Promotions\Actions;

use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponRedemption;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/**
 * Changes a coupon. Orders already placed keep what they froze (ADR: orders are snapshots), so every term may change,
 * except the code once an order used it: orders and redemptions name it.
 */
class UpdateCoupon
{
    /** @param  array<string, mixed>  $data  validated by UpdateCouponRequest */
    public function handle(Coupon $coupon, array $data): Coupon
    {
        return DB::transaction(function () use ($coupon, $data) {
            $coupon = Coupon::query()->whereKey($coupon->id)->lockForUpdate()->firstOrFail();
            $before = CouponWriter::snapshot($coupon);

            if (isset($data['code']) && $data['code'] !== $coupon->code && CouponRedemption::query()->where('coupon_id', $coupon->id)->exists()) {
                throw new ApiException('COUPON_IN_USE', __('This coupon has been used on orders, so its code cannot change.'), 409);
            }

            $coupon->fill(CouponWriter::columns($data));
            CouponWriter::normalise($coupon);
            $coupon->save();
            CouponWriter::syncScopes($coupon, $data);

            Audit::record('coupon.updated', $coupon, $before, CouponWriter::snapshot($coupon));

            return $coupon->refresh()->load('scopes');
        });
    }
}
