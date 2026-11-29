<?php

require_once __DIR__.'/ReportsHelpers.php';

use App\Modules\Reporting\Queries\CategoryBrandReport;
use App\Modules\Reporting\Queries\CodReport;
use App\Modules\Reporting\Queries\CouponReport;
use App\Modules\Reporting\Queries\CustomerReport;
use App\Modules\Reporting\Queries\DashboardReport;
use App\Modules\Reporting\Queries\InventoryReport;
use App\Modules\Reporting\Queries\OrderReport;
use App\Modules\Reporting\Queries\ProductReport;
use App\Modules\Reporting\Queries\SalesReport;
use App\Modules\Reporting\Support\ReportRange;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

function rptMoney(int $poisha): array
{
    return ['amount' => $poisha, 'currency' => 'BDT'];
}

it('reports sales per day with exact totals and Dhaka day boundaries', function () {
    seedReportShop();
    $id = DB::table('orders')->where('placed_at', '2026-11-10 12:00:00')->value('id');
    $paymentId = DB::table('payments')->insertGetId(['public_id' => (string) Str::ulid(), 'order_id' => $id, 'method' => 'cod', 'provider' => 'cod', 'amount' => '800.00', 'status' => 'paid', 'refunded_amount' => '50.00', 'created_at' => now(), 'updated_at' => now()]);
    DB::table('refunds')->insert(['public_id' => (string) Str::ulid(), 'payment_id' => $paymentId, 'amount' => '50.00', 'method' => 'cash', 'status' => 'completed', 'completed_at' => '2026-11-11 07:00:00', 'created_at' => now(), 'updated_at' => now()]);

    $data = getReport('reports/sales', RPT_RANGE)->assertOk()->json('data');

    expect($data['period'])->toBe(['from' => '2026-11-10', 'to' => '2026-11-11', 'days' => 2, 'timezone' => 'Asia/Dhaka'])
        ->and($data['group'])->toBe('day')
        ->and($data['series'])->toHaveCount(2)
        ->and($data['series'][0])->toMatchArray([
            'date' => '2026-11-10', 'orders' => 2, 'cancelled_orders' => 0, 'gross_sales' => rptMoney(170000), 'discounts' => rptMoney(10000), 'delivery_charges' => rptMoney(16000),
            'tax' => rptMoney(0), 'refunds' => rptMoney(0), 'net_sales' => rptMoney(160000), 'total_revenue' => rptMoney(176000), 'average_order_value' => rptMoney(88000),
        ])
        ->and($data['series'][1])->toMatchArray([
            'date' => '2026-11-11', 'orders' => 1, 'cancelled_orders' => 1, 'gross_sales' => rptMoney(50000), 'refunds' => rptMoney(5000), 'refund_count' => 1,
            'net_sales' => rptMoney(45000), 'total_revenue' => rptMoney(56000),
        ])
        ->and($data['totals'])->toMatchArray([
            'orders' => 3, 'cancelled_orders' => 1, 'gross_sales' => rptMoney(220000), 'discounts' => rptMoney(10000), 'delivery_charges' => rptMoney(22000), 'refunds' => rptMoney(5000),
            'net_sales' => rptMoney(205000), 'total_revenue' => rptMoney(232000), 'average_order_value' => rptMoney(77333),
        ]);
});

it('groups sales by week and month and fills empty buckets with zeros', function () {
    seedReportShop();

    $weeks = getReport('reports/sales', ['from' => '2026-11-02', 'to' => '2026-11-15', 'group' => 'week'])->assertOk()->json('data.series');
    expect(array_column($weeks, 'date'))->toBe(['2026-11-02', '2026-11-09'])
        ->and($weeks[0]['orders'])->toBe(0)       // E (Nov 1) is before the range
        ->and($weeks[1]['orders'])->toBe(5);      // A, B, F, H (Nov 9 23:59 Dhaka) and D (Nov 12 00:00 Dhaka)

    $months = getReport('reports/sales', ['from' => '2026-10-20', 'to' => '2026-11-20', 'group' => 'month'])->assertOk()->json('data.series');
    expect(array_column($months, 'date'))->toBe(['2026-10-01', '2026-11-01'])->and($months[0]['orders'])->toBe(0)->and($months[0]['total_revenue'])->toBe(rptMoney(0))
        ->and($months[1]['orders'])->toBe(6);

    $days = getReport('reports/sales', ['from' => '2026-11-12', 'to' => '2026-11-13'])->json('data.series');
    expect($days[0]['orders'])->toBe(1)->and($days[1]['orders'])->toBe(0);   // D is Nov 12 00:00 Dhaka
});

it('validates the range', function () {
    getReport('reports/sales', ['from' => '2026-11-12', 'to' => '2026-11-10'])->assertUnprocessable()->assertJsonValidationErrors('to');
    getReport('reports/sales', ['from' => '2025-01-01', 'to' => '2026-11-10'])->assertUnprocessable()->assertJsonValidationErrors('to');
    getReport('reports/sales', ['from' => 'yesterday'])->assertUnprocessable()->assertJsonValidationErrors('from');
    getReport('reports/sales', ['group' => 'year'])->assertUnprocessable();
    getReport('reports/sales', ['from' => '2025-11-10', 'to' => '2026-11-10'])->assertOk();   // exactly 366 days
});

it('defaults to the last 30 days', function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-29 10:00:00', 'Asia/Dhaka'));
    $data = getReport('reports/sales')->assertOk()->json('data');
    expect($data['period']['from'])->toBe('2026-10-31')->and($data['period']['to'])->toBe('2026-11-29')->and($data['period']['days'])->toBe(30)->and($data['series'])->toHaveCount(30);
});

it('ranks products and variants with revenue, cost and margin from the snapshots', function () {
    $s = seedReportShop();

    $data = getReport('reports/products', RPT_RANGE)->assertOk()->json('data');
    expect($data['items'])->toHaveCount(1)
        ->and($data['items'][0])->toMatchArray(['units' => 5, 'revenue' => rptMoney(210000), 'cost' => rptMoney(120000), 'gross_margin' => rptMoney(90000), 'margin_bp' => 4286, 'units_without_cost' => 1, 'variant_id' => null])
        ->and($data['no_sales'])->toHaveCount(1);

    $variants = getReport('reports/products', RPT_RANGE + ['group_by' => 'variant', 'sort' => 'units'])->json('data.items');
    expect(array_column($variants, 'variant_id'))->toBe([$s['v1'], $s['v2']])
        ->and($variants[0])->toMatchArray(['units' => 4, 'revenue' => rptMoney(190000), 'cost' => rptMoney(120000), 'gross_margin' => rptMoney(70000)])
        ->and($variants[1])->toMatchArray(['units' => 1, 'revenue' => rptMoney(20000), 'cost' => rptMoney(0), 'units_without_cost' => 1]);

    $one = getReport('reports/products', RPT_RANGE + ['group_by' => 'variant', 'sort' => 'margin', 'limit' => 1])->json('data.items');
    expect($one)->toHaveCount(1)->and($one[0]['variant_id'])->toBe($s['v1']);
});

it('filters products by category and brand', function () {
    seedReportShop();
    $categoryId = DB::table('products')->value('category_id');
    $brand = DB::table('brands')->insertGetId(['slug' => 'acme', 'name_en' => 'Acme', 'name_bn' => 'অ্যাকমি', 'created_at' => now(), 'updated_at' => now()]);

    expect(getReport('reports/products', RPT_RANGE + ['category_id' => $categoryId])->json('data.items'))->toHaveCount(1);
    expect(getReport('reports/products', RPT_RANGE + ['category_id' => $categoryId + 999])->json('data.items'))->toBe([]);
    expect(getReport('reports/products', RPT_RANGE + ['brand_id' => $brand])->json('data.items'))->toBe([]);

    Cache::flush();
    DB::table('products')->limit(1)->update(['brand_id' => $brand]);
    $branded = DB::table('products')->where('brand_id', $brand)->value('id');
    $items = getReport('reports/products', RPT_RANGE + ['brand_id' => $brand])->json('data.items');
    expect($items)->toHaveCount(DB::table('order_items')->where('product_id', $branded)->exists() ? 1 : 0);
});

it('lists products with no sales in the period', function () {
    seedReportShop();
    $unsold = getReport('reports/products', RPT_RANGE)->json('data.no_sales');
    expect($unsold)->toHaveCount(1)->and($unsold[0]['id'])->not->toBe(DB::table('order_items')->value('product_id'));

    Cache::flush();
    DB::table('products')->update(['published_at' => '2026-11-20 00:00:00']);   // published after the period: not "unsold"
    expect(getReport('reports/products', RPT_RANGE)->json('data.no_sales'))->toBe([]);
});

it('splits sales by category and by brand', function () {
    seedReportShop();
    $categories = getReport('reports/categories', RPT_RANGE)->assertOk()->json('data');
    expect($categories['total_revenue'])->toBe(rptMoney(210000))->and($categories['rows'])->toHaveCount(1)
        ->and($categories['rows'][0])->toMatchArray(['units' => 5, 'revenue' => rptMoney(210000), 'share_bp' => 10000, 'products_sold' => 1]);

    $brands = getReport('reports/brands', RPT_RANGE)->assertOk()->json('data');
    expect($brands['rows'][0])->toMatchArray(['id' => null, 'revenue' => rptMoney(210000), 'share_bp' => 10000]);
});

it('reports customers: new, returning, guests and the best spenders', function () {
    seedReportShop();
    $data = getReport('reports/customers', RPT_RANGE)->assertOk()->json('data');

    expect($data)->toMatchArray([
        'orders' => 3, 'customers' => 2, 'new_customers' => 1, 'returning_customers' => 1, 'new_share_bp' => 5000, 'orders_per_customer' => '1.50',
        'guest_orders' => 2, 'guest_share_bp' => 6667, 'registrations' => 1,
    ])->and($data['top_customers'])->toHaveCount(2)
        ->and($data['top_customers'][0])->toMatchArray(['phone' => '8801711000001', 'orders' => 2, 'spend' => rptMoney(176000), 'is_guest' => true, 'is_new' => true, 'average_order_value' => rptMoney(88000)])
        ->and($data['top_customers'][1])->toMatchArray(['phone' => '8801711000002', 'orders' => 1, 'spend' => rptMoney(56000), 'name' => 'Rahim', 'is_guest' => false, 'is_new' => false]);

    expect(getReport('reports/customers', RPT_RANGE + ['limit' => 1])->json('data.top_customers'))->toHaveCount(1);
});

it('reports orders by status, method, zone, district, reasons and fulfilment times', function () {
    $s = seedReportShop();
    DB::table('order_status_history')->insert([
        ['order_id' => $s['a'], 'machine' => 'shipment', 'from_status' => null, 'to_status' => 'picked_up', 'actor_type' => 'staff', 'created_at' => '2026-11-10 00:30:00'],
        ['order_id' => $s['a'], 'machine' => 'shipment', 'from_status' => 'picked_up', 'to_status' => 'delivered', 'actor_type' => 'staff', 'created_at' => '2026-11-10 18:30:00'],
    ]);

    $data = getReport('reports/orders', RPT_RANGE)->assertOk()->json('data');

    expect($data['total'])->toBe(4)
        ->and($data['by_status'])->toBe(['pending_payment' => 0, 'pending_confirmation' => 1, 'confirmed' => 1, 'processing' => 0, 'completed' => 1, 'cancelled' => 1])
        ->and($data['by_payment_method'])->toBe([['method' => 'cod', 'orders' => 4, 'revenue' => rptMoney(232000)]])
        ->and(array_column($data['by_zone'], 'orders', 'code'))->toBe(['inside_dhaka' => 3, 'outside_dhaka' => 1])
        ->and($data['by_district'])->toHaveCount(1)->and($data['by_district'][0])->toMatchArray(['orders' => 2, 'revenue' => rptMoney(96000)])
        ->and($data['cancellation_reasons'])->toBe([['reason' => 'Changed my mind', 'count' => 1]])
        ->and($data['timings']['confirmed'])->toBe(['average_minutes' => 60, 'orders' => 2])    // A: 90 min, B: 30 min
        ->and($data['timings']['dispatched'])->toBe(['average_minutes' => 360, 'orders' => 1])
        ->and($data['timings']['delivered'])->toBe(['average_minutes' => 1440, 'orders' => 1]);
});

it('values the stock and lists low, out and slow stock with the ledger totals', function () {
    $this->travelTo(CarbonImmutable::parse('2026-11-29 12:00:00', 'Asia/Dhaka'));
    $s = seedReportShop();

    $data = getReport('reports/inventory', ['from' => '2026-11-29', 'to' => '2026-11-29', 'slow_days' => 7])->assertOk()->json('data');

    expect($data['valuation'])->toBe(['units_on_hand' => 23, 'at_cost' => rptMoney(600000), 'at_selling_price' => rptMoney(1060000), 'units_without_cost' => 3])
        ->and($data['low_stock']['count'])->toBe(1)->and($data['low_stock']['items'][0])->toMatchArray(['variant_id' => $s['v2'], 'on_hand' => 3, 'available' => 3])
        ->and($data['out_of_stock']['count'])->toBe(1)->and($data['out_of_stock']['items'][0]['variant_id'])->toBe($s['v3'])
        ->and($data['slow_movers']['count'])->toBe(2)->and(array_column($data['slow_movers']['items'], 'variant_id'))->toBe([$s['v1'], $s['v2']])
        ->and(collect($data['movements'])->firstWhere('type', 'opening'))->toMatchArray(['units_in' => 23, 'units_out' => 0]);

    expect(getReport('reports/inventory', ['from' => '2026-11-29', 'to' => '2026-11-29', 'slow_days' => 30])->json('data.slow_movers.count'))->toBe(0);
});

it('reports COD collected, settled and outstanding with success and return rates by courier and zone', function () {
    $s = seedReportShop();
    $first = rptShipment($s['a'], 'Steadfast', 'delivered', '960.00', '2026-11-10 10:00:00');
    rptShipment($s['b'], 'Pathao', 'delivered', '800.00', '2026-11-10 13:00:00');
    rptShipment($s['f'], 'Steadfast', 'returned_to_merchant', '560.00', '2026-11-11 11:00:00');
    rptShipment($s['d'], 'Steadfast', 'delivered', '500.00', '2026-11-11 18:00:00');   // booked outside the period
    $courier = DB::table('couriers')->value('id');
    $settlement = DB::table('cod_settlements')->insertGetId(['courier_id' => $courier, 'reference' => 'S1', 'period_start' => '2026-11-01', 'period_end' => '2026-11-10', 'status' => 'settled', 'created_at' => now(), 'updated_at' => now()]);
    DB::table('cod_settlement_items')->insert(['cod_settlement_id' => $settlement, 'shipment_id' => $first, 'expected' => '960.00', 'collected' => '960.00', 'created_at' => now(), 'updated_at' => now()]);

    $data = getReport('reports/cod', RPT_RANGE)->assertOk()->json('data');

    expect($data['totals'])->toMatchArray([
        'shipments' => 3, 'delivered' => 2, 'returned' => 1, 'in_flight' => 0, 'success_bp' => 6667, 'return_bp' => 3333,
        'cod_collected' => rptMoney(176000), 'cod_settled' => rptMoney(96000), 'cod_outstanding' => rptMoney(80000), 'cod_returned' => rptMoney(56000),
    ])->and(array_column($data['by_courier'], 'courier'))->toBe(['Pathao', 'Steadfast'])
        ->and($data['by_courier'][1])->toMatchArray(['delivered' => 1, 'returned' => 1, 'success_bp' => 5000, 'cod_collected' => rptMoney(96000), 'cod_outstanding' => rptMoney(0)])
        ->and($data['by_courier'][0])->toMatchArray(['cod_outstanding' => rptMoney(80000), 'return_bp' => 0])
        ->and($data['by_zone'])->toHaveCount(2)->and(array_column($data['by_zone'], 'zone'))->toBe(['inside_dhaka', 'outside_dhaka']);
});

it('reports the discount each coupon gave', function () {
    $s = seedReportShop();
    $coupon = DB::table('coupons')->insertGetId(['code' => 'SAVE100', 'name_en' => 'Save', 'name_bn' => 'সেভ', 'type' => 'fixed', 'value' => '100.00', 'created_at' => now(), 'updated_at' => now()]);
    DB::table('coupon_redemptions')->insert([
        ['coupon_id' => $coupon, 'order_id' => $s['a'], 'phone' => '8801711000001', 'discount_amount' => '100.00', 'delivery_discount' => '20.00', 'released_at' => null, 'created_at' => '2026-11-10 00:00:00', 'updated_at' => now()],
        ['coupon_id' => $coupon, 'order_id' => $s['c'], 'phone' => '8801711000002', 'discount_amount' => '50.00', 'delivery_discount' => '0.00', 'released_at' => '2026-11-11 08:00:00', 'created_at' => '2026-11-11 05:00:00', 'updated_at' => now()],
        ['coupon_id' => $coupon, 'order_id' => $s['d'], 'phone' => '8801711000003', 'discount_amount' => '70.00', 'delivery_discount' => '0.00', 'released_at' => null, 'created_at' => '2026-11-11 18:00:00', 'updated_at' => now()],
    ]);

    $data = getReport('reports/coupons', RPT_RANGE)->assertOk()->json('data');
    expect($data['totals'])->toBe(['redemptions' => 1, 'discount' => rptMoney(10000), 'delivery_discount' => rptMoney(2000)])
        ->and($data['coupons'])->toHaveCount(1)->and($data['coupons'][0])->toMatchArray(['code' => 'SAVE100', 'redemptions' => 1, 'released' => 1, 'discount' => rptMoney(10000)]);
});

it('adds the previous-period comparison to the dashboard and keeps its old fields', function () {
    seedReportShop();
    $data = getReport('dashboard', RPT_RANGE)->assertOk()->json('data');

    expect($data)->toHaveKeys(['sales', 'orders', 'customers', 'products', 'inventory', 'payments', 'cod', 'delivery', 'period', 'comparison'])
        ->and($data['period'])->toBe(['from' => '2026-11-10', 'to' => '2026-11-11', 'days' => 2, 'timezone' => 'Asia/Dhaka'])
        ->and($data['comparison']['previous_period']['from'])->toBe('2026-11-08')->and($data['comparison']['previous_period']['to'])->toBe('2026-11-09')
        ->and($data['comparison']['revenue'])->toBe(['value' => rptMoney(232000), 'previous' => rptMoney(40000), 'change_bp' => 48000])
        ->and($data['comparison']['orders'])->toBe(['value' => 3, 'previous' => 1, 'change_bp' => 20000])
        ->and($data['comparison']['average_order_value'])->toBe(['value' => rptMoney(77333), 'previous' => rptMoney(40000), 'change_bp' => 9333])
        ->and($data['comparison']['new_customers'])->toBe(['value' => 1, 'previous' => 0, 'change_bp' => null]);

    expect(getReport('dashboard')->assertOk()->json('data.comparison.revenue'))->toHaveKeys(['value', 'previous', 'change_bp']);
});

it('serves a cached second call with plain arrays and the same money shapes', function () {
    seedReportShop();
    $first = getReport('reports/sales', RPT_RANGE)->assertOk()->json('data');
    DB::table('orders')->update(['status' => 'cancelled']);
    $second = getReport('reports/sales', RPT_RANGE)->assertOk()->json('data');

    expect($second)->toBe($first)->and($second['totals']['total_revenue'])->toBe(rptMoney(232000));

    $range = ReportRange::make('2026-11-10', '2026-11-11');
    foreach ([
        fn () => SalesReport::get($range), fn () => ProductReport::get($range),
        fn () => CategoryBrandReport::get($range, 'category'), fn () => CategoryBrandReport::get($range, 'brand'),
        fn () => CustomerReport::get($range), fn () => OrderReport::get($range),
        fn () => InventoryReport::get($range), fn () => CodReport::get($range),
        fn () => CouponReport::get($range), fn () => DashboardReport::get($range),
    ] as $get) {
        $get();
        expect(reportHasObject($get()))->toBeFalse();
    }
});

it('gates reports by reports.view and exports by reports.export', function () {
    foreach (['admin', 'accounts-manager', 'super-admin'] as $role) {
        getReport('reports/sales', RPT_RANGE, $role)->assertOk();
        getReport('exports/sales', RPT_RANGE, $role)->assertOk();
    }
    foreach (['order-manager', 'customer-support', 'delivery-manager', null] as $role) {
        getReport('reports/sales', RPT_RANGE, $role)->assertForbidden();
        getReport('exports/sales', RPT_RANGE, $role)->assertForbidden();
    }
    app('auth')->forgetGuards();
    test()->withHeaders([])->getJson('/api/v1/admin/reports/cod')->assertUnauthorized();
});

function csvLines(string $path, array $query = RPT_RANGE, ?string $role = 'admin'): array
{
    $res = getReport($path, $query, $role)->assertOk();
    $body = $res->streamedContent();
    expect($res->headers->get('Content-Type'))->toContain('text/csv')->and($res->headers->get('Content-Disposition'))->toContain('attachment')->and(str_starts_with($body, "\xEF\xBB\xBF"))->toBeTrue();

    return array_map('str_getcsv', explode("\n", trim(substr($body, 3))));
}

it('exports sales as CSV with a BOM, plain decimals and an audit row', function () {
    seedReportShop();
    $rows = csvLines('exports/sales');

    expect($rows[0])->toBe(['Date', 'Orders', 'Cancelled orders', 'Gross sales', 'Discounts', 'Delivery charges', 'Tax', 'Refunds', 'Net sales', 'Total revenue', 'Average order value'])
        ->and($rows[1])->toBe(['2026-11-10', '2', '0', '1700.00', '100.00', '160.00', '0.00', '0.00', '1600.00', '1760.00', '880.00'])
        ->and($rows)->toHaveCount(3);
    $this->assertDatabaseHas('audit_logs', ['action' => 'report.exported']);
});

it('exports one row per order with customer, address, zone, courier and consignment', function () {
    $s = seedReportShop();
    rptShipment($s['a'], 'Steadfast', 'delivered', '960.00', '2026-11-10 10:00:00', 'SF-777');
    $rows = csvLines('exports/orders');

    expect($rows)->toHaveCount(5)->and($rows[0][0])->toBe('Order')->and($rows[0])->toContain('Courier', 'Consignment', 'Phone', 'Zone');
    $a = collect($rows)->first(fn ($r) => ($r[4] ?? '') === '8801711000001' && ($r[2] ?? '') === 'completed');
    expect($a)->not->toBeNull()
        ->and($a[11])->toBe('inside_dhaka')->and($a[16])->toBe('960.00')->and($a[17])->toBe('SAVE100')->and($a[20])->toBe('Steadfast')->and($a[21])->toBe('SF-777')->and($a[22])->toBe('delivered')
        ->and($a[10])->toBe('House 1, Road 2');
});

it('exports products, customers, inventory, cod and coupons', function () {
    $s = seedReportShop();
    rptShipment($s['a'], 'Steadfast', 'delivered', '960.00', '2026-11-10 10:00:00', 'SF-1');

    expect(csvLines('exports/products', RPT_RANGE + ['group_by' => 'variant'])[1])->toContain('4', '1900.00', '1200.00', '700.00');
    $customers = csvLines('exports/customers');
    expect($customers[0][0])->toBe('Phone')->and($customers[1])->toContain('8801711000001', '1760.00', 'new')->and($customers[2])->toContain('returning');
    expect(csvLines('exports/inventory', ['slow_days' => 7])[0])->toContain('SKU', 'Value at cost')->and(csvLines('exports/inventory')[1])->toContain('20');
    expect(csvLines('exports/cod')[1])->toContain('SF-1', 'Steadfast', 'inside_dhaka', '960.00', 'no');
    expect(csvLines('exports/coupons')[0])->toContain('Code', 'Redemptions');
    getReport('exports/unknown', RPT_RANGE)->assertNotFound();
});

it('keeps spreadsheet formulas out of exported text', function () {
    seedReportShop();
    DB::table('orders')->where('customer_phone', '8801711000001')->update(['customer_name' => '=HYPERLINK("x")']);
    $rows = csvLines('exports/customers');
    expect($rows[1][1])->toBe("'=HYPERLINK(\"x\")");
});
