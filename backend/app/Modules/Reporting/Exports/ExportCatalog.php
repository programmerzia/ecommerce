<?php

namespace App\Modules\Reporting\Exports;

use App\Modules\Orders\Contracts\OrderReports;
use App\Modules\Payments\Contracts\OrderPayments;
use App\Modules\Reporting\Queries\CodReport;
use App\Modules\Reporting\Queries\CouponReport;
use App\Modules\Reporting\Queries\InventoryReport;
use App\Modules\Reporting\Queries\ProductReport;
use App\Modules\Reporting\Queries\SalesReport;
use App\Modules\Reporting\Support\ReportRange;
use App\Modules\Reporting\Support\Reports;
use App\Modules\Shipping\Contracts\OrderShipments;
use App\Platform\Money\Money;
use Generator;

/** RPT-04: for each export type, its header and its rows (a generator, so a big export never sits in memory). */
final class ExportCatalog
{
    public const TYPES = ['sales', 'products', 'customers', 'orders', 'inventory', 'cod', 'coupons'];

    private const CHUNK = 1000;

    /**
     * @param  array<string, mixed>  $params  the report filters (`group`, `group_by`, `category_id`, `brand_id`, `sort`, `slow_days`)
     * @return array{header: list<string>, rows: iterable<list<scalar|null>>}
     */
    public static function make(string $type, ReportRange $range, array $params = []): array
    {
        return match ($type) {
            'sales' => self::sales($range, $params['group'] ?? 'day'),
            'products' => self::products($range, $params),
            'customers' => self::customers($range),
            'orders' => self::orders($range),
            'inventory' => self::inventory(),
            'cod' => self::cod($range),
            'coupons' => self::coupons($range),
        };
    }

    private static function d(?Money $m): ?string
    {
        return $m?->toDecimal();
    }

    private static function dec(mixed $money): ?string
    {
        return $money === null ? null : Reports::money($money)->toDecimal();
    }

    /** @return array{header: list<string>, rows: iterable<list<scalar|null>>} */
    private static function sales(ReportRange $range, string $group): array
    {
        $report = SalesReport::build($range, $group);
        $rows = array_map(fn (array $r) => [
            $r['date'], $r['orders'], $r['cancelled_orders'], self::d($r['gross_sales']), self::d($r['discounts']), self::d($r['delivery_charges']), self::d($r['tax']),
            self::d($r['refunds']), self::d($r['net_sales']), self::d($r['total_revenue']), self::d($r['average_order_value']),
        ], $report['series']);

        return ['header' => ['Date', 'Orders', 'Cancelled orders', 'Gross sales', 'Discounts', 'Delivery charges', 'Tax', 'Refunds', 'Net sales', 'Total revenue', 'Average order value'], 'rows' => $rows];
    }

    /** @param  array<string, mixed>  $params @return array{header: list<string>, rows: iterable<list<scalar|null>>} */
    private static function products(ReportRange $range, array $params): array
    {
        $p = ProductReport::normalise($params + ['limit' => CsvExport::MAX_ROWS]);
        $p['limit'] = CsvExport::MAX_ROWS;
        $items = ProductReport::build($range, $p)['items'];

        return [
            'header' => ['Product ID', 'Variant ID', 'SKU', 'Name (EN)', 'Name (BN)', 'Variant (EN)', 'Units sold', 'Revenue', 'Cost', 'Gross margin', 'Margin %', 'Units without cost'],
            'rows' => array_map(fn (array $i) => [
                $i['product_id'], $i['variant_id'], $i['sku'], $i['name_en'], $i['name_bn'], $i['variant_label_en'], $i['units'], self::d($i['revenue']), self::d($i['cost']),
                self::d($i['gross_margin']), $i['margin_bp'] === null ? null : number_format($i['margin_bp'] / 100, 2, '.', ''), $i['units_without_cost'],
            ], $items),
        ];
    }

    /** @return array{header: list<string>, rows: iterable<list<scalar|null>>} */
    private static function customers(ReportRange $range): array
    {
        $gen = (function () use ($range): Generator {
            $after = null;
            while (($rows = app(OrderReports::class)->customerRows($range->start, $range->end, $after, self::CHUNK)) !== []) {
                $after = end($rows)['phone'];
                foreach ($rows as $c) {
                    yield [$c['phone'], $c['name'], $c['is_guest'] ? 'guest' : 'registered', $c['orders'], self::dec($c['spend']), $c['first_order_at'] >= $range->start->format('Y-m-d H:i:s') ? 'new' : 'returning', $c['last_order_at']];
                }
            }
        })();

        return ['header' => ['Phone', 'Name', 'Type', 'Orders', 'Spend', 'New or returning', 'Last order (UTC)'], 'rows' => $gen];
    }

    /** @return array{header: list<string>, rows: iterable<list<scalar|null>>} */
    private static function orders(ReportRange $range): array
    {
        $gen = (function () use ($range): Generator {
            $after = 0;
            while (($rows = app(OrderReports::class)->orderRows($range->start, $range->end, $after, self::CHUNK)) !== []) {
                $after = end($rows)['id'];
                $ids = array_column($rows, 'id');
                $payments = app(OrderPayments::class)->forOrders($ids);
                $shipments = app(OrderShipments::class)->forOrders($ids);
                foreach ($rows as $o) {
                    $parcels = $shipments[$o['id']] ?? [];
                    yield [
                        $o['order_number'], $o['placed_at'], $o['status'], $o['customer_name'], $o['customer_phone'], $o['customer_email'], $o['is_guest'] ? 'guest' : 'registered',
                        $o['division'], $o['district'], $o['upazila'], $o['address_line'], $o['zone'], self::dec($o['subtotal']), self::dec($o['discount']), self::dec($o['delivery']),
                        self::dec($o['tax']), self::dec($o['total']), $o['coupon'], $o['payment_method'], isset($payments[$o['id']]) ? $payments[$o['id']]->status->value : null,
                        implode('; ', array_unique(array_map(fn ($s) => $s->courierName, $parcels))), implode('; ', array_map(fn ($s) => $s->consignmentId, $parcels)),
                        $parcels === [] ? null : end($parcels)->status->value,
                    ];
                }
            }
        })();

        return [
            'header' => ['Order', 'Placed at (UTC)', 'Status', 'Customer', 'Phone', 'Email', 'Customer type', 'Division', 'District', 'Upazila', 'Address', 'Zone', 'Subtotal', 'Discount',
                'Delivery charge', 'Tax', 'Total', 'Coupon', 'Payment method', 'Payment status', 'Courier', 'Consignment', 'Shipment status'],
            'rows' => $gen,
        ];
    }

    /** @return array{header: list<string>, rows: iterable<list<scalar|null>>} */
    private static function inventory(): array
    {
        $gen = (function (): Generator {
            foreach (InventoryReport::variantRows(true) as $r) {
                yield [$r['sku'], $r['name_en'], $r['name_bn'], $r['is_active'] ? 'active' : 'inactive', $r['on_hand'], $r['reserved'], $r['available'], $r['threshold'],
                    self::d($r['cost']), self::d($r['price']), self::d($r['cost']?->times($r['on_hand'])), self::d($r['price']->times($r['on_hand'])), $r['last_sold_at']];
            }
        })();

        return ['header' => ['SKU', 'Name (EN)', 'Name (BN)', 'Variant', 'On hand', 'Reserved', 'Available', 'Low stock threshold', 'Unit cost', 'Selling price', 'Value at cost', 'Value at price', 'Last sold (UTC)'], 'rows' => $gen];
    }

    /** @return array{header: list<string>, rows: iterable<list<scalar|null>>} */
    private static function cod(ReportRange $range): array
    {
        $gen = (function () use ($range): Generator {
            foreach (CodReport::rows($range) as $r) {
                yield [$r['consignment_id'], $r['courier_name'], $r['zone'], $r['status'], self::dec($r['cod_amount']), self::dec($r['delivery_fee']), $r['booked_at'], $r['delivered_at'], $r['returned_at'], $r['settled'] ? 'yes' : 'no'];
            }
        })();

        return ['header' => ['Consignment', 'Courier', 'Zone', 'Status', 'COD amount', 'Delivery fee', 'Booked (UTC)', 'Delivered (UTC)', 'Returned (UTC)', 'Settled'], 'rows' => $gen];
    }

    /** @return array{header: list<string>, rows: iterable<list<scalar|null>>} */
    private static function coupons(ReportRange $range): array
    {
        $rows = array_map(fn (array $c) => [$c['code'], $c['name_en'], $c['name_bn'], $c['type'], $c['redemptions'], $c['released'], self::d($c['discount']), self::d($c['delivery_discount'])], CouponReport::build($range)['coupons']);

        return ['header' => ['Code', 'Name (EN)', 'Name (BN)', 'Type', 'Redemptions', 'Released', 'Discount', 'Delivery discount'], 'rows' => $rows];
    }
}
