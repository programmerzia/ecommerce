<?php

require_once __DIR__.'/../Cart/CartHelpers.php';

use App\Modules\Geo\Database\Seeders\GeoSeeder;
use App\Modules\Geo\Models\Upazila;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;

/** Seeds the locations once per test and returns the id of an upazila by English name (Dhanmondi: inside Dhaka, ৳60). */
function upazila(string $name = 'Dhanmondi'): int
{
    if (! Upazila::query()->exists()) {
        test()->seed(GeoSeeder::class);
    }

    return (int) Upazila::query()->where('name_en', $name)->value('id');
}

function addLine(array $headers, int $variantId, int $quantity = 1): void
{
    cartCall('POST', '/cart/items', $headers, ['variant_id' => $variantId, 'quantity' => $quantity])->assertOk();
}

function quote(array $headers, int $upazilaId, string $method = 'cod'): TestResponse
{
    return cartCall('POST', '/checkout/calculate', $headers, ['upazila_id' => $upazilaId, 'payment_method' => $method]);
}

/** A complete place-order body for a guest; `expected` is the grand total in poisha. */
function orderBody(int $upazilaId, int $expected, array $overrides = []): array
{
    return array_replace_recursive([
        'customer' => ['name' => 'Tanvir Ahmed', 'phone' => '01822334455', 'email' => null],
        'address' => ['upazila_id' => $upazilaId, 'address_line' => 'Road 7, House 12', 'landmark' => 'Near the mosque'],
        'payment_method' => 'cod',
        'expected_total' => ['amount' => $expected, 'currency' => 'BDT'],
        'note' => 'Call before coming',
    ], $overrides);
}

function placeOrder(array $headers, array $body, ?string $key = null): TestResponse
{
    return cartCall('POST', '/checkout/place-order', $headers + ['Idempotency-Key' => $key ?? (string) Str::uuid()], $body);
}

/** Puts the variants in the guest's (or customer's) cart, asks for the quote and places the order with its total. */
function placeOrderFor(array $headers, array $lines, string $upazila = 'Dhanmondi', array $overrides = []): TestResponse
{
    foreach ($lines as $variantId => $quantity) {
        addLine($headers, $variantId, $quantity);
    }
    $id = upazila($upazila);
    $total = quote($headers, $id)->assertOk()->json('data.grand_total.amount');

    return placeOrder($headers, orderBody($id, $total, $overrides));
}
