<?php

namespace App\Modules\Reporting\Queries;

use App\Modules\Promotions\Contracts\CouponReports;
use App\Modules\Reporting\Support\ReportRange;
use App\Modules\Reporting\Support\Reports;
use App\Platform\Money\Money;

/** RPT-02 coupon performance: redemptions and the discount given, per coupon, for redemptions made in the period. */
final class CouponReport
{
    /** @return array<string, mixed> */
    public static function get(ReportRange $range): array
    {
        return Reports::cached('coupons', $range, [], fn () => self::build($range));
    }

    /** @return array<string, mixed> */
    public static function build(ReportRange $range): array
    {
        $redemptions = 0;
        $discount = Money::zero();
        $delivery = Money::zero();
        $rows = [];
        foreach (app(CouponReports::class)->redemptions($range->start, $range->end) as $r) {
            $redemptions += $r['redemptions'];
            $discount = $discount->plus(Reports::money($r['discount']));
            $delivery = $delivery->plus(Reports::money($r['delivery_discount']));
            $rows[] = array_merge($r, ['discount' => Reports::money($r['discount']), 'delivery_discount' => Reports::money($r['delivery_discount'])]);
        }

        return [
            'period' => $range->toArray(),
            'totals' => ['redemptions' => $redemptions, 'discount' => $discount, 'delivery_discount' => $delivery],
            'coupons' => $rows,
        ];
    }
}
