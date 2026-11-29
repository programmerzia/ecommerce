<?php

namespace App\Modules\Promotions\Queries;

use App\Modules\Promotions\Contracts\CouponReports;
use DateTimeInterface;
use Illuminate\Support\Facades\DB;

/** RPT-02: coupon performance. */
class CouponReportQueries implements CouponReports
{
    public function redemptions(DateTimeInterface $from, DateTimeInterface $to): array
    {
        return DB::table('coupon_redemptions')->join('coupons', 'coupons.id', '=', 'coupon_redemptions.coupon_id')
            ->where('coupon_redemptions.created_at', '>=', $from)->where('coupon_redemptions.created_at', '<', $to)
            ->selectRaw('coupons.code, max(coupons.name_en) as name_en, max(coupons.name_bn) as name_bn, max(coupons.type) as type, '
                .'coalesce(sum(coupon_redemptions.released_at is null), 0) as redemptions, coalesce(sum(coupon_redemptions.released_at is not null), 0) as released, '
                .'coalesce(sum(case when coupon_redemptions.released_at is null then discount_amount end), 0) as discount, '
                .'coalesce(sum(case when coupon_redemptions.released_at is null then delivery_discount end), 0) as delivery_discount')
            ->groupBy('coupons.code')->orderByRaw('discount desc')->orderBy('coupons.code')->get()
            ->map(fn ($r) => [
                'code' => $r->code, 'name_en' => $r->name_en, 'name_bn' => $r->name_bn, 'type' => $r->type,
                'redemptions' => (int) $r->redemptions, 'released' => (int) $r->released,
                'discount' => (string) $r->discount, 'delivery_discount' => (string) $r->delivery_discount,
            ])->all();
    }
}
