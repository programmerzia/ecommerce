<?php

namespace App\Modules\Reporting\Queries;

use App\Modules\Identity\Contracts\CustomerStatistics;
use App\Modules\Orders\Contracts\OrderReports;
use App\Modules\Reporting\Support\ReportRange;
use App\Modules\Reporting\Support\Reports;

/** RPT-02 customers: a customer is a phone number, guests included. New = the first order ever falls inside the period. */
final class CustomerReport
{
    /** @return array<string, mixed> */
    public static function get(ReportRange $range, int $limit = 10): array
    {
        return Reports::cached('customers', $range, ['limit' => $limit], fn () => self::build($range, $limit));
    }

    /** @return array<string, mixed> */
    public static function build(ReportRange $range, int $limit): array
    {
        $orders = app(OrderReports::class);
        $s = $orders->customerSummary($range->start, $range->end);

        return [
            'period' => $range->toArray(),
            'orders' => $s['orders'], 'customers' => $s['customers'], 'new_customers' => $s['new_customers'], 'returning_customers' => $s['returning_customers'],
            'new_share_bp' => Reports::shareBp($s['new_customers'], $s['customers']),
            'orders_per_customer' => $s['customers'] === 0 ? '0.00' : number_format($s['orders'] / $s['customers'], 2, '.', ''),
            'guest_orders' => $s['guest_orders'], 'guest_share_bp' => Reports::shareBp($s['guest_orders'], $s['orders']),
            'registrations' => app(CustomerStatistics::class)->registeredBetween($range->start, $range->end),
            'top_customers' => array_map(fn (array $c) => self::present($c, $range), $orders->topCustomers($range->start, $range->end, $limit)),
        ];
    }

    /** @param  array<string, mixed>  $c @return array<string, mixed> */
    public static function present(array $c, ReportRange $range): array
    {
        $spend = Reports::money($c['spend']);

        return [
            'phone' => $c['phone'], 'name' => $c['name'], 'is_guest' => $c['is_guest'], 'orders' => $c['orders'], 'spend' => $spend,
            'average_order_value' => Reports::average($spend, $c['orders']), 'last_order_at' => $c['last_order_at'],
            'is_new' => $c['first_order_at'] >= $range->start->format('Y-m-d H:i:s'),
        ];
    }
}
