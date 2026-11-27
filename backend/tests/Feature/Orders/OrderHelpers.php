<?php

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** A bare order row (and its vendor order) in a given status, for lifecycle tests. Returns [id, public id]. */
function bareOrder(string $status = 'pending_confirmation'): array
{
    test()->seed(HouseVendorSeeder::class);
    $publicId = (string) Str::ulid();
    $number = 'ORD-'.strtoupper(Str::random(8));
    $id = DB::table('orders')->insertGetId([
        'public_id' => $publicId, 'order_number' => $number, 'customer_name' => 'A', 'customer_phone' => '8801711000000',
        'status' => $status, 'payment_method' => 'cod', 'subtotal' => '100.00', 'grand_total' => '100.00',
        'delivery_zone_code' => 'inside_dhaka', 'placed_at' => now(), 'created_at' => now(), 'updated_at' => now(),
    ]);
    DB::table('vendor_orders')->insert([
        'order_id' => $id, 'vendor_id' => DB::table('vendors')->value('id'), 'sub_order_number' => $number.'-1', 'status' => $status,
        'subtotal' => '100.00', 'net_payable' => '100.00', 'created_at' => now(), 'updated_at' => now(),
    ]);

    return [$id, $publicId];
}
