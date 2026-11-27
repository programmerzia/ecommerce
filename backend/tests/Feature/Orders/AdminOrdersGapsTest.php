<?php

require_once __DIR__.'/OrderHelpers.php';

use Illuminate\Support\Facades\DB;

/*
| ORD-06 gaps: permissions on the admin order reads, invalid filters, and filter combinations.
*/

/** Two orders: Alice (inside Dhaka, cash on delivery) and Bob (outside Dhaka, placed five days ago). Returns [aliceId, bobId]. */
function gapAdminOrders(): array
{
    [$a] = stockedVariants([50]);
    [, $aliceH] = customerWithToken('8801711000001');
    [, $bobH] = customerWithToken('8801711000002');
    $alice = placedOrder($aliceH, [$a => 1], ['customer' => ['name' => 'Alice Rahman', 'phone' => '01711000001']]);
    $bob = placedOrder($bobH, [$a => 2], ['customer' => ['name' => 'Bob Karim', 'phone' => '01711000002']]);
    DB::table('orders')->where('public_id', $bob['id'])->update(['placed_at' => now()->subDays(5), 'delivery_zone_code' => 'outside_dhaka']);

    return [$alice['id'], $bob['id']];
}

it('refuses the detail of an order to a staff member without orders.view, and the list too', function () {
    [$alice] = gapAdminOrders();
    actingAsStaff('inventory-manager');

    $this->getJson('/api/v1/admin/orders')->assertStatus(403)->assertJsonPath('code', 'FORBIDDEN');
    $this->getJson("/api/v1/admin/orders/{$alice}")->assertStatus(403)->assertJsonPath('code', 'FORBIDDEN');
});

it('answers 422 for unknown payment statuses, malformed dates and a date_to before date_from', function (string $query) {
    gapAdminOrders();
    actingAsStaff('order-manager');

    $this->getJson("/api/v1/admin/orders?{$query}")->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
})->with([
    'unknown payment_status' => ['payment_status=captured'],
    'day-first date' => ['date_from=27-11-2026'],
    'date_to before date_from' => ['date_from=2026-11-20&date_to=2026-11-10'],
]);

it('returns only the orders matching each combination of filters, and an empty list when nothing matches', function () {
    [$alice, $bob] = gapAdminOrders();
    actingAsStaff('order-manager');
    $ids = fn (string $qs) => array_column($this->getJson('/api/v1/admin/orders'.$qs)->assertOk()->json('data'), 'id');

    expect($ids('?q=alice'))->toBe([$alice])                                              // name search is case-insensitive
        ->and($ids('?q=01711000002'))->toBe([$bob])                                         // phone with the leading zero
        ->and($ids('?status=pending_confirmation&payment_status=paid'))->toBe([])
        ->and($ids('?zone=outside_dhaka&payment_method=cod&date_from='.now()->subDays(6)->toDateString()))->toBe([$bob])
        ->and($ids('?zone=outside_dhaka&date_to='.now()->subDays(6)->toDateString()))->toBe([])
        ->and($ids('?zone=no_such_zone'))->toBe([])
        ->and($ids('?status=cancelled&q=Bob'))->toBe([]);
});
