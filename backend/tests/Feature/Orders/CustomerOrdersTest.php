<?php

require_once __DIR__.'/OrderHelpers.php';

use Illuminate\Support\Facades\DB;

/*
| ORD-04: GET /orders, GET /orders/{id}, POST /orders/track.
*/

it('lists only the signed-in customer\'s orders, newest first, paginated', function () {
    [$a] = stockedVariants([20]);
    [$alice, $aliceH] = customerWithToken('8801711000001');
    [, $bobH] = customerWithToken('8801711000002');

    $first = placedOrder($aliceH, [$a => 1]);
    $second = placedOrder($aliceH, [$a => 2]);
    placedOrder($bobH, [$a => 1]);
    DB::table('orders')->where('public_id', $first['id'])->update(['placed_at' => now()->subDay()]);

    $res = cartCall('GET', '/orders', $aliceH)->assertOk();
    expect(array_column($res->json('data'), 'id'))->toBe([$second['id'], $first['id']])
        ->and($res->json('meta.total'))->toBe(2);

    $row = $res->json('data.0');
    expect($row)->toHaveKeys(['id', 'order_number', 'status', 'display_status', 'payment_method', 'payment_status', 'grand_total', 'item_count', 'items', 'placed_at', 'can_cancel'])
        ->and($row['item_count'])->toBe(2)
        ->and($row['payment_status'])->toBe('pending')
        ->and($row['display_status'])->toBe('Pending Confirmation')
        ->and($row['grand_total'])->toBe(['amount' => 200000, 'currency' => 'BDT']);

    expect(cartCall('GET', '/orders?per_page=1&page=2', $aliceH)->assertOk()->json('data.0.id'))->toBe($first['id']);
    cartCall('GET', '/orders')->assertStatus(401);
    expect(cartCall('GET', '/orders', asGuest())->status())->toBe(401);
});

it('shows one order with items, address, totals, payment, display status and timeline, and never a cost or staff data', function () {
    [$a] = stockedVariants([20]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 1]);
    DB::table('order_items')->update(['purchase_cost' => '640.00']);
    DB::table('order_notes')->insert(['order_id' => DB::table('orders')->value('id'), 'staff_id' => DB::table('staff')->value('id'), 'body' => 'internal secret', 'created_at' => now(), 'updated_at' => now()]);

    $res = cartCall('GET', '/orders/'.$order['id'], $headers)->assertOk();
    $d = $res->json('data');

    expect($d['id'])->toBe($order['id'])
        ->and($d['order_number'])->toBe($order['order_number'])
        ->and($d['status'])->toBe('pending_confirmation')
        ->and($d['display_status'])->toBe('Pending Confirmation')
        ->and($d['payment_status'])->toBe('pending')
        ->and($d['can_cancel'])->toBeTrue()
        ->and($d['items'])->toHaveCount(1)
        ->and($d['items'][0])->toMatchArray(['sku' => 'STOCKED-0', 'quantity' => 1, 'unit_price' => ['amount' => 100000, 'currency' => 'BDT'], 'line_total' => ['amount' => 100000, 'currency' => 'BDT']])
        ->and($d['address'])->toMatchArray(['recipient_name' => 'Tanvir Ahmed', 'address_line' => 'Road 7, House 12'])
        ->and($d['address']['upazila']['name_en'])->toBe('Dhanmondi')
        ->and($d['address']['district']['name_bn'])->not->toBe('')
        ->and($d['subtotal'])->toBe(['amount' => 100000, 'currency' => 'BDT'])
        ->and($d['delivery_charge'])->toBe(['amount' => 6000, 'currency' => 'BDT'])
        ->and($d['grand_total'])->toBe(['amount' => 106000, 'currency' => 'BDT'])
        ->and($d['payment'])->toMatchArray(['method' => 'cod', 'status' => 'pending', 'redirect_url' => null])
        ->and($d['shipments'])->toBe([])
        ->and($d['timeline'])->toHaveCount(1)
        ->and($d['timeline'][0])->toMatchArray(['display_status' => 'Pending Confirmation', 'note' => 'Order placed']);

    $raw = $res->getContent();
    expect($raw)->not->toContain('purchase_cost')->not->toContain('internal secret')->not->toContain('staff')->not->toContain('actor')
        ->and($raw)->not->toContain('640');
});

it('answers 404 for another customer\'s order and for an unknown id, and 401 without a token', function () {
    [$a] = stockedVariants([20]);
    [, $aliceH] = customerWithToken('8801711000001');
    [, $bobH] = customerWithToken('8801711000002');
    $order = placedOrder($aliceH, [$a => 1]);

    cartCall('GET', '/orders/'.$order['id'], $bobH)->assertStatus(404)->assertJsonPath('code', 'NOT_FOUND');
    cartCall('GET', '/orders/'.(string) Str::ulid(), $aliceH)->assertStatus(404)->assertJsonPath('code', 'NOT_FOUND');
    cartCall('GET', '/orders/'.$order['id'])->assertStatus(401);
    cartCall('GET', '/orders/'.$order['id'], $aliceH)->assertOk();
});

it('tracks a guest order by order number and phone in any phone format', function () {
    [$a] = stockedVariants([20]);
    $order = placedOrder(asGuest(), [$a => 1]);

    foreach (['01822334455', '+8801822334455', '8801822334455', '01822-334455'] as $phone) {
        $res = cartCall('POST', '/orders/track', [], ['order_number' => strtolower($order['order_number']), 'phone' => $phone])->assertOk();
        expect($res->json('data.id'))->toBe($order['id'])->and($res->json('data.items'))->toHaveCount(1);
    }
});

it('gives one generic failure whether the order number or the phone is wrong, or the phone is malformed', function () {
    [$a] = stockedVariants([20]);
    $order = placedOrder(asGuest(), [$a => 1]);

    $wrongNumber = cartCall('POST', '/orders/track', [], ['order_number' => 'ORD-ZZZZZZZZ', 'phone' => '01822334455'])->assertStatus(404);
    $wrongPhone = cartCall('POST', '/orders/track', [], ['order_number' => $order['order_number'], 'phone' => '01999999999'])->assertStatus(404);
    $badPhone = cartCall('POST', '/orders/track', [], ['order_number' => $order['order_number'], 'phone' => 'abc'])->assertStatus(404);

    expect($wrongNumber->json())->toBe($wrongPhone->json())->and($wrongPhone->json())->toBe($badPhone->json())
        ->and($wrongNumber->json('code'))->toBe('NOT_FOUND');

    cartCall('POST', '/orders/track', [], ['order_number' => $order['order_number']])->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
});

it('throttles order lookups to 10 a minute per IP', function () {
    for ($i = 0; $i < 10; $i++) {
        cartCall('POST', '/orders/track', [], ['order_number' => 'ORD-AAAAAAAA', 'phone' => '01822334455'])->assertStatus(404);
    }

    cartCall('POST', '/orders/track', [], ['order_number' => 'ORD-AAAAAAAA', 'phone' => '01822334455'])->assertStatus(429)->assertJsonPath('code', 'RATE_LIMITED');
});
