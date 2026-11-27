<?php

namespace App\Modules\Promotions\Actions;

use App\Modules\Promotions\Models\Coupon;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class CreateCoupon
{
    /** @param  array<string, mixed>  $data  validated by StoreCouponRequest */
    public function handle(array $data): Coupon
    {
        return DB::transaction(function () use ($data) {
            $coupon = new Coupon(CouponWriter::columns($data));
            CouponWriter::normalise($coupon);
            $coupon->save();
            CouponWriter::syncScopes($coupon, $data);

            Audit::record('coupon.created', $coupon, null, CouponWriter::snapshot($coupon));

            return $coupon->refresh()->load('scopes');
        });
    }
}
