<?php

require_once __DIR__.'/../Shipping/ShippingHelpers.php';

use App\Modules\Geo\Database\Seeders\GeoSeeder;
use App\Modules\Shipping\Database\Seeders\CouriersSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** GET an admin report as the given role. */
function getReport(string $path, array $query = [], ?string $role = 'admin')
{
    asRole($role);

    return test()->getJson('/api/v1/admin/'.$path.($query ? '?'.http_build_query($query) : ''));
}

/** The reporting period every test below uses: Dhaka days 10 and 11 November 2026. */
const RPT_RANGE = ['from' => '2026-11-10', 'to' => '2026-11-11'];

function reportHasObject(mixed $value): bool
{
    return is_object($value) || (is_array($value) && collect($value)->contains(fn ($v) => reportHasObject($v)));
}

/**
 * Inserts an order with its items straight into the tables.
 *
 * @param  array<string, mixed>  $o  lines: [variantId, quantity, unitPrice, cost|null, itemDiscount], delivery, status, placed (UTC), phone, customer_id, ...
 */
function rptOrder(array $o): int
{
    $vendorId = DB::table('vendors')->value('id');
    $subtotal = $discount = 0;
    foreach ($o['lines'] as [, $qty, $price, , $disc]) {
        $subtotal += $qty * $price;
        $discount += $disc;
    }
    $delivery = $o['delivery'] ?? 60;
    $fmt = fn (int|float $v) => number_format($v, 2, '.', '');
    $id = DB::table('orders')->insertGetId([
        'public_id' => (string) Str::ulid(), 'order_number' => 'R'.strtoupper(Str::random(12)), 'customer_id' => $o['customer_id'] ?? null,
        'customer_name' => $o['name'] ?? 'Buyer '.$o['phone'], 'customer_phone' => $o['phone'], 'status' => $o['status'] ?? 'confirmed', 'payment_method' => $o['method'] ?? 'cod',
        'subtotal' => $fmt($subtotal), 'discount_total' => $fmt($discount), 'delivery_charge' => $fmt($delivery), 'tax_total' => '0.00',
        'grand_total' => $fmt($subtotal - $discount + $delivery), 'coupon_code' => $o['coupon'] ?? null, 'delivery_zone_code' => $o['zone'] ?? 'inside_dhaka',
        'placed_at' => $o['placed'], 'confirmed_at' => $o['confirmed'] ?? null, 'cancelled_at' => $o['cancelled'] ?? null, 'cancel_reason' => $o['reason'] ?? null,
        'created_at' => now(), 'updated_at' => now(),
    ]);
    $voId = DB::table('vendor_orders')->insertGetId([
        'order_id' => $id, 'vendor_id' => $vendorId, 'sub_order_number' => 'S'.$id.Str::random(6), 'status' => 'confirmed', 'subtotal' => $fmt($subtotal),
        'net_payable' => $fmt($subtotal), 'created_at' => now(), 'updated_at' => now(),
    ]);
    foreach ($o['lines'] as [$variant, $qty, $price, $cost, $disc]) {
        DB::table('order_items')->insert([
            'order_id' => $id, 'vendor_order_id' => $voId, 'product_id' => DB::table('product_variants')->where('id', $variant)->value('product_id'), 'variant_id' => $variant,
            'sku' => DB::table('product_variants')->where('id', $variant)->value('sku'), 'name_en' => 'Item', 'name_bn' => 'আইটেম', 'quantity' => $qty,
            'unit_price' => $fmt($price), 'purchase_cost' => $cost === null ? null : $fmt($cost), 'discount_amount' => $fmt($disc), 'line_total' => $fmt($qty * $price),
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }
    if (isset($o['district'])) {
        test()->seed(GeoSeeder::class);
        $d = DB::table('districts')->first();
        $div = DB::table('divisions')->where('id', $d->division_id)->first();
        $up = DB::table('upazilas')->where('district_id', $d->id)->first();
        DB::table('order_addresses')->insert([
            'order_id' => $id, 'recipient_name' => 'Rec', 'phone' => $o['phone'], 'division_id' => $div->id, 'district_id' => $d->id, 'upazila_id' => $up->id,
            'division_name_en' => $div->name_en, 'division_name_bn' => $div->name_bn, 'district_name_en' => $d->name_en, 'district_name_bn' => $d->name_bn,
            'upazila_name_en' => $up->name_en, 'upazila_name_bn' => $up->name_bn, 'address_line' => 'House 1, Road 2', 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    return $id;
}

/** A shipment of an order (courier row seeded on first use). */
function rptShipment(int $orderId, string $courierName, string $status, string $cod, string $booked, ?string $consignment = null): int
{
    test()->seed(CouriersSeeder::class);
    $voId = DB::table('vendor_orders')->where('order_id', $orderId)->value('id');

    return DB::table('shipments')->insertGetId([
        'public_id' => (string) Str::ulid(), 'order_id' => $orderId, 'vendor_order_id' => $voId, 'courier_id' => DB::table('couriers')->value('id'), 'courier_name' => $courierName,
        'consignment_id' => $consignment ?? 'C'.Str::random(8), 'status' => $status, 'cod_amount' => $cod, 'booked_at' => $booked,
        'delivered_at' => $status === 'delivered' ? $booked : null, 'returned_at' => $status === 'returned_to_merchant' ? $booked : null,
        'created_at' => now(), 'updated_at' => now(),
    ]);
}

/**
 * The known data set: two products (v1, v2 of the first; v3 of the second, which never sells) and these orders, UTC, Dhaka is +6:
 * A guest P1 Nov 9 18:30 (= Nov 10 00:30 Dhaka) 2 x v1 @500 cost 300, item discount 100, delivery 60 -> 960, completed.
 * B guest P1 Nov 10 12:00, v1 @500 cost 300 + v2 @200 no cost, delivery 100 -> 800, confirmed.
 * C P2 Nov 11 05:00, 3 x v2 @200, delivery 60 -> 660, cancelled "Changed my mind".
 * F registered P2 Nov 11 10:00, v1 @500, delivery 60 -> 560, pending_confirmation.
 * D Nov 11 18:00 (= Nov 12 00:00 Dhaka, outside) and H Nov 9 17:59 (= Nov 9 23:59 Dhaka, outside, previous period, 400 total).
 * E P2 Nov 1, before the period, which makes P2 a returning customer.
 *
 * @return array<string, int>
 */
function seedReportShop(): array
{
    [$v1, $v2] = stockedVariants([20, 3], 'rpt-a');
    [$v3] = stockedVariants([0], 'rpt-b');
    DB::table('product_variants')->whereIn('id', [$v1, $v2, $v3])->update(['regular_price' => '1000.00']);
    DB::table('product_variants')->where('id', $v1)->update(['selling_price' => '500.00', 'purchase_cost' => '300.00']);
    DB::table('product_variants')->where('id', $v2)->update(['selling_price' => '200.00', 'purchase_cost' => null]);
    DB::table('product_variants')->where('id', $v3)->update(['selling_price' => '100.00', 'purchase_cost' => '40.00']);
    DB::table('products')->update(['published_at' => '2026-01-01 00:00:00']);
    DB::table('inventories')->where('variant_id', $v2)->update(['low_stock_threshold' => 5]);

    $customer = DB::table('customers')->insertGetId(['public_id' => (string) Str::ulid(), 'phone' => '8801711000002', 'status' => 'active', 'locale' => 'bn', 'created_at' => '2026-11-10 08:00:00', 'updated_at' => now()]);
    DB::table('customers')->insert(['public_id' => (string) Str::ulid(), 'phone' => '8801711000009', 'status' => 'active', 'locale' => 'bn', 'created_at' => '2026-11-05 08:00:00', 'updated_at' => now()]);

    $a = rptOrder(['phone' => '8801711000001', 'placed' => '2026-11-09 18:30:00', 'confirmed' => '2026-11-09 20:00:00', 'status' => 'completed', 'district' => true,
        'lines' => [[$v1, 2, 500, 300, 100]], 'delivery' => 60, 'coupon' => 'SAVE100']);
    $b = rptOrder(['phone' => '8801711000001', 'placed' => '2026-11-10 12:00:00', 'confirmed' => '2026-11-10 12:30:00', 'lines' => [[$v1, 1, 500, 300, 0], [$v2, 1, 200, null, 0]], 'delivery' => 100, 'zone' => 'outside_dhaka']);
    $c = rptOrder(['phone' => '8801711000002', 'placed' => '2026-11-11 05:00:00', 'status' => 'cancelled', 'cancelled' => '2026-11-11 06:00:00', 'reason' => 'Changed my mind', 'district' => true,
        'lines' => [[$v2, 3, 200, null, 0]], 'delivery' => 60]);
    $f = rptOrder(['phone' => '8801711000002', 'customer_id' => $customer, 'name' => 'Rahim', 'placed' => '2026-11-11 10:00:00', 'status' => 'pending_confirmation', 'lines' => [[$v1, 1, 500, 300, 0]], 'delivery' => 60]);
    $d = rptOrder(['phone' => '8801711000003', 'placed' => '2026-11-11 18:00:00', 'lines' => [[$v1, 1, 500, 300, 0]]]);
    $h = rptOrder(['phone' => '8801711000005', 'placed' => '2026-11-09 17:59:00', 'lines' => [[$v2, 1, 200, null, 0]], 'delivery' => 200]);
    $e = rptOrder(['phone' => '8801711000002', 'placed' => '2026-11-01 05:00:00', 'status' => 'completed', 'lines' => [[$v1, 1, 500, 300, 0]]]);

    return compact('v1', 'v2', 'v3', 'a', 'b', 'c', 'd', 'e', 'f', 'h');
}
