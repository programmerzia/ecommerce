<?php

namespace App\Modules\Reporting\Queries;

use App\Modules\Catalog\Contracts\CatalogStatistics;
use App\Modules\Identity\Contracts\CustomerStatistics;
use App\Modules\Inventory\Contracts\StockAlerts;
use App\Modules\Orders\Contracts\OrderStatistics;
use App\Modules\Payments\Contracts\PaymentStatistics;
use App\Modules\Shipping\Contracts\DeliveryStatistics;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;

/**
 * The admin dashboard KPIs (RPT-01, SRS §14.1), assembled only from other modules' statistics contracts and cached
 * for a minute (the figures are aggregates over the whole shop; one cached copy serves every staff member).
 * "Today" and "this month" start at midnight in `platform.business_timezone` (Asia/Dhaka). Money is `{amount, currency}`.
 */
final class DashboardReport
{
    public const CACHE_KEY = 'reporting:dashboard';

    public const TTL_SECONDS = 60;

    /** The delivery performance window. */
    public const PERFORMANCE_DAYS = 30;

    /** @return array<string, mixed> */
    public static function get(): array
    {
        return Cache::remember(self::CACHE_KEY, self::TTL_SECONDS,
            // Plain arrays only: the cache refuses to unserialize objects such as Money.
            fn () => json_decode(json_encode(self::build(), JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR));
    }

    public static function forget(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /** @return array<string, mixed> */
    private static function build(): array
    {
        $now = CarbonImmutable::now();
        $zone = (string) config('platform.business_timezone');
        // Midnight in the shop's timezone, expressed in UTC: the database stores UTC and binds a date as written.
        $today = $now->setTimezone($zone)->startOfDay();
        $month = $today->startOfMonth()->utc();
        $today = $today->utc();

        $orders = app(OrderStatistics::class);
        $payments = app(PaymentStatistics::class);
        $statuses = $orders->countsByStatus();
        $salesToday = $orders->sales($today);
        $salesMonth = $orders->sales($month);
        $salesTotal = $orders->sales();
        $customers = app(CustomerStatistics::class);
        $products = app(CatalogStatistics::class)->productCounts();
        $stock = app(StockAlerts::class)->counts();
        $delivery = app(DeliveryStatistics::class)->performance($now->subDays(self::PERFORMANCE_DAYS)->utc());

        return [
            'generated_at' => $now->toIso8601String(),
            'timezone' => $zone,
            'sales' => [
                'today' => ['amount' => $salesToday['amount'], 'orders' => $salesToday['orders']],
                'month' => ['amount' => $salesMonth['amount'], 'orders' => $salesMonth['orders']],
                'total' => ['amount' => $salesTotal['amount'], 'orders' => $salesTotal['orders']],
            ],
            'orders' => [
                'total' => array_sum($statuses),
                'pending' => $statuses['pending_payment'] + $statuses['pending_confirmation'],
                'pending_payment' => $statuses['pending_payment'],
                'pending_confirmation' => $statuses['pending_confirmation'],
                'confirmed' => $statuses['confirmed'],
                'processing' => $statuses['processing'],
                'completed' => $statuses['completed'],
                'delivered' => $delivery['delivered_orders'],
                'cancelled' => $statuses['cancelled'],
                'needs_review' => $orders->needingReview(),
            ],
            'customers' => [
                'total' => $customers->total(),
                'new_this_month' => $customers->registeredSince($month),
            ],
            'products' => $products,
            'inventory' => [
                'low_stock_variants' => $stock['low_stock'],
                'out_of_stock_variants' => $stock['out_of_stock'],
            ],
            'payments' => [
                'by_method' => self::rows($payments->byMethod(), 'method', 'paid'),
                'by_status' => self::rows($payments->byStatus(), 'status', 'amount'),
            ],
            'cod' => $payments->codCollection(),
            'delivery' => [
                'window_days' => self::PERFORMANCE_DAYS,
                'delivered' => $delivery['delivered'],
                'returned' => $delivery['returned'],
                'in_flight' => $delivery['in_flight'],
                'success_bp' => $delivery['success_bp'],
                'average_hours' => $delivery['average_hours'],
            ],
        ];
    }

    /**
     * @param  array<string, array<string, mixed>>  $rows  keyed by the dimension value
     * @return list<array<string, mixed>>
     */
    private static function rows(array $rows, string $key, string $moneyField): array
    {
        $out = [];
        foreach ($rows as $value => $row) {
            $out[] = [$key => $value, 'count' => $row['count'], $moneyField => $row[$moneyField]];
        }

        return $out;
    }
}
