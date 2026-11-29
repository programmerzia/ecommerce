<?php

namespace App\Modules\Reporting\Queries;

use App\Modules\Orders\Contracts\OrderReports;
use App\Modules\Payments\Contracts\PaymentReports;
use App\Modules\Reporting\Support\ReportRange;
use App\Modules\Reporting\Support\Reports;
use App\Platform\Money\Money;

/**
 * RPT-02 sales over time. Orders count by the dashboard's rule: not cancelled, by placed time. `gross_sales` is the item subtotal,
 * `net_sales` = gross - discounts - refunds (completed refunds by the day they completed), `total_revenue` = the grand totals
 * (gross - discounts + delivery + tax), the figure the dashboard calls sales.
 */
final class SalesReport
{
    public const GROUPS = ['day', 'week', 'month'];

    /** @return array<string, mixed> */
    public static function get(ReportRange $range, string $group = 'day'): array
    {
        return Reports::cached('sales', $range, ['group' => $group], fn () => self::build($range, $group));
    }

    /** @return array<string, mixed> */
    public static function build(ReportRange $range, string $group): array
    {
        $sold = collect(app(OrderReports::class)->salesSeries($range->start, $range->end, $range->offset, $group))->keyBy('bucket');
        $refunds = collect(app(PaymentReports::class)->refundsSeries($range->start, $range->end, $range->offset, $group))->keyBy('bucket');

        $series = [];
        $totals = self::blank();
        foreach (Reports::buckets($range, $group) as $date) {
            $row = self::row($sold->get($date), $refunds->get($date));
            $series[] = ['date' => $date] + self::present($row);
            foreach (['orders', 'cancelled', 'refunds_count'] as $k) {
                $totals[$k] += $row[$k];
            }
            foreach (['gross', 'discounts', 'delivery', 'tax', 'refunds', 'total'] as $k) {
                $totals[$k] = $totals[$k]->plus($row[$k]);
            }
        }

        return ['period' => $range->toArray(), 'group' => $group, 'series' => $series, 'totals' => self::present($totals)];
    }

    /** @return array<string, mixed> */
    private static function blank(): array
    {
        return ['orders' => 0, 'cancelled' => 0, 'refunds_count' => 0, 'gross' => Money::zero(), 'discounts' => Money::zero(), 'delivery' => Money::zero(),
            'tax' => Money::zero(), 'refunds' => Money::zero(), 'total' => Money::zero()];
    }

    /** @param  array<string, mixed>|null  $sold @param  array<string, mixed>|null  $refunds @return array<string, mixed> */
    private static function row(?array $sold, ?array $refunds): array
    {
        return [
            'orders' => $sold['orders'] ?? 0, 'cancelled' => $sold['cancelled'] ?? 0, 'refunds_count' => $refunds['refunds'] ?? 0,
            'gross' => Reports::money($sold['gross'] ?? null), 'discounts' => Reports::money($sold['discounts'] ?? null),
            'delivery' => Reports::money($sold['delivery'] ?? null), 'tax' => Reports::money($sold['tax'] ?? null),
            'refunds' => Reports::money($refunds['amount'] ?? null), 'total' => Reports::money($sold['total'] ?? null),
        ];
    }

    /** @param  array<string, mixed>  $r @return array<string, mixed> */
    private static function present(array $r): array
    {
        return [
            'orders' => $r['orders'], 'cancelled_orders' => $r['cancelled'],
            'gross_sales' => $r['gross'], 'discounts' => $r['discounts'], 'delivery_charges' => $r['delivery'], 'tax' => $r['tax'],
            'refunds' => $r['refunds'], 'refund_count' => $r['refunds_count'],
            'net_sales' => $r['gross']->minus($r['discounts'])->minus($r['refunds']),
            'total_revenue' => $r['total'], 'average_order_value' => Reports::average($r['total'], $r['orders']),
        ];
    }
}
