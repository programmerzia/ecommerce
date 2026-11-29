<?php

namespace App\Modules\Reporting\Queries;

use App\Modules\Orders\Contracts\OrderReports;
use App\Modules\Reporting\Support\ReportRange;
use App\Modules\Reporting\Support\Reports;

/** RPT-02 orders placed in the period by status, payment method, zone and district, cancellation reasons and fulfilment times. */
final class OrderReport
{
    /** @return array<string, mixed> */
    public static function get(ReportRange $range): array
    {
        return Reports::cached('orders', $range, [], fn () => self::build($range));
    }

    /** @return array<string, mixed> */
    public static function build(ReportRange $range): array
    {
        $b = app(OrderReports::class)->breakdown($range->start, $range->end);
        $money = fn (array $rows) => array_map(fn (array $r) => array_merge($r, ['revenue' => Reports::money($r['revenue'])]), $rows);

        return [
            'period' => $range->toArray(),
            'total' => array_sum($b['by_status']),
            'by_status' => $b['by_status'],
            'by_payment_method' => $money($b['by_payment_method']),
            'by_zone' => $money($b['by_zone']),
            'by_district' => $money($b['by_district']),
            'cancellation_reasons' => $b['cancellation_reasons'],
            'timings' => $b['timings'],
        ];
    }
}
