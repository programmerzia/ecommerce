<?php

namespace App\Modules\Promotions\Actions;

use App\Modules\Promotions\Models\Coupon;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

/** Activate / deactivate. Asking for the state the coupon already has changes nothing and writes no audit row. */
class SetCouponActive
{
    public function handle(Coupon $coupon, bool $active): Coupon
    {
        return DB::transaction(function () use ($coupon, $active) {
            $changed = Coupon::query()->whereKey($coupon->id)->where('is_active', ! $active)->update(['is_active' => $active, 'updated_at' => now()]);
            if ($changed === 1) {
                Audit::record($active ? 'coupon.activated' : 'coupon.deactivated', $coupon, ['is_active' => ! $active], ['is_active' => $active]);
            }

            return $coupon->refresh()->load('scopes');
        });
    }
}
