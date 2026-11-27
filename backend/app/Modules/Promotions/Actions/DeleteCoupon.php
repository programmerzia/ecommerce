<?php

namespace App\Modules\Promotions\Actions;

use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponRedemption;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/**
 * Deletes a coupon that was never used (no redemption row, even a released one). A used coupon is history: deactivate
 * it instead. The delete is a real one (scopes cascade), so the code can be created again.
 */
class DeleteCoupon
{
    public function handle(Coupon $coupon): void
    {
        DB::transaction(function () use ($coupon) {
            $coupon = Coupon::query()->whereKey($coupon->id)->lockForUpdate()->firstOrFail();
            if ($coupon->used_count > 0 || CouponRedemption::query()->where('coupon_id', $coupon->id)->exists()) {
                throw new ApiException('COUPON_IN_USE', __('This coupon has been used on orders. Deactivate it instead.'), 409);
            }

            $snapshot = CouponWriter::snapshot($coupon);
            $coupon->delete();

            Audit::record('coupon.deleted', $coupon, $snapshot, null);
        });
    }
}
