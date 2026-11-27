<?php

require_once __DIR__.'/ShippingHelpers.php';

use Illuminate\Support\Facades\DB;

/*
| The cancellation guard (ORD-05 with Shipping), permissions, and what the customer and staff see.
*/

it('cancels a not-yet-picked-up shipment with the order and releases the stock once', function () {
    [$a] = stockedVariants([10]);
    [$order, $headers] = confirmedOrder([$a => 3]);
    $shipmentId = bookedShipment($order['id']);

    $res = cancelAsOwner($headers, $order['id'], 'Found it cheaper')->assertOk();
    cancelAsOwner($headers, $order['id'], 'again')->assertOk();   // a repeat changes nothing

    expect($res->json('data'))->toMatchArray(['status' => 'cancelled', 'display_status' => 'Cancelled', 'can_cancel' => false])
        ->and($res->json('data.shipments.0.status'))->toBe('cancelled')
        ->and($res->json('data.payment.status'))->toBe('cancelled')
        ->and(array_column($res->json('data.timeline'), 'display_status'))->toBe(['Pending Confirmation', 'Confirmed', 'Processing', 'Ready to Ship', 'Cancelled'])
        ->and(DB::table('shipments')->value('cancelled_at'))->not->toBeNull()
        ->and(stockOf($a))->toBe(['on_hand' => 10, 'reserved' => 0])
        ->and(DB::table('stock_movements')->where('type', 'release')->count())->toBe(1)
        ->and(DB::table('stock_movements')->where('type', 'sale')->count())->toBe(0)
        ->and(DB::table('order_status_history')->where('machine', 'shipment')->orderByDesc('id')->first())
        ->toMatchArray(['from_status' => 'pending', 'to_status' => 'cancelled', 'actor_type' => 'customer']);

    moveShipment($shipmentId, 'picked-up')->assertStatus(409)->assertJsonPath('code', 'INVALID_STATUS_TRANSITION');
    expect(stockOf($a))->toBe(['on_hand' => 10, 'reserved' => 0]);
    assertStockConsistent();
});

it('refuses to cancel once the parcel has been picked up, for the customer, the guest and staff', function () {
    [$a] = stockedVariants([10]);
    [$order, $headers] = confirmedOrder([$a => 2]);
    $shipmentId = bookedShipment($order['id']);
    moveShipment($shipmentId, 'picked-up')->assertOk();

    expect(customerOrder($headers, $order['id'])['can_cancel'])->toBeFalse();
    cancelAsOwner($headers, $order['id'])->assertStatus(409)->assertJsonPath('code', 'ORDER_NOT_CANCELLABLE')
        ->assertJsonPath('errors', ['status' => 'processing', 'reason' => 'dispatched']);
    cartCall('POST', '/orders/cancel', ['Idempotency-Key' => 'g-1'], ['order_number' => $order['order_number'], 'phone' => '01822334455', 'reason' => 'Please cancel'])
        ->assertStatus(409)->assertJsonPath('code', 'ORDER_NOT_CANCELLABLE');
    adminJson('POST', "/orders/{$order['id']}/cancel", ['reason' => 'Customer called'], [], 'order-manager')
        ->assertStatus(409)->assertJsonPath('code', 'ORDER_NOT_CANCELLABLE');

    expect(DB::table('orders')->value('status'))->toBe('processing')
        ->and(DB::table('shipments')->value('status'))->toBe('picked_up')
        ->and(DB::table('payments')->value('status'))->toBe('pending')
        ->and(stockOf($a))->toBe(['on_hand' => 8, 'reserved' => 0]);
    assertStockConsistent();
});

it('names the permission on every shipment endpoint', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 1]);
    $shipmentId = bookedShipment($order['id']);

    // order-manager: shipments.view only.
    bookShipment($order['id'], [], null, 'order-manager')->assertForbidden()->assertJsonPath('code', 'FORBIDDEN');
    moveShipment($shipmentId, 'picked-up', null, 'order-manager')->assertForbidden();
    adminJson('GET', "/shipments/{$shipmentId}", [], [], 'order-manager')->assertOk()->assertJsonPath('data.id', $shipmentId);

    // customer-support: no shipment permission at all.
    adminJson('GET', "/shipments/{$shipmentId}", [], [], 'customer-support')->assertForbidden();
    moveShipment($shipmentId, 'cancel', null, 'customer-support')->assertForbidden();
    moveShipment($shipmentId, 'delivered', null, null)->assertForbidden();

    // admin holds shipments.manage.
    moveShipment($shipmentId, 'picked-up', null, 'admin')->assertOk();

    // A customer token is not a staff token.
    app('auth')->forgetGuards();
    [, $headers] = customerWithToken('8801799999999');
    $this->withHeaders($headers)->getJson("/api/v1/admin/shipments/{$shipmentId}")->assertUnauthorized();

    expect(DB::table('shipments')->value('status'))->toBe('picked_up');
});

it('shows the customer the shipment without staff data, and staff everything', function () {
    [$a] = stockedVariants([10]);
    [$order, $headers] = confirmedOrder([$a => 1]);
    $shipmentId = bookedShipment($order['id'], ['consignment_id' => 'SF-42', 'note' => 'Call the guard first']);
    moveShipment($shipmentId, 'picked-up', 'Rider Karim took it')->assertOk();

    $customer = customerOrder($headers, $order['id']);
    $s = $customer['shipments'][0];
    expect(array_keys($s))->toBe(['id', 'courier_name', 'consignment_id', 'tracking_url', 'status', 'cod_amount', 'events', 'booked_at',
        'picked_up_at', 'delivered_at', 'returned_at', 'cancelled_at'])
        ->and($s)->toMatchArray(['id' => $shipmentId, 'courier_name' => 'Steadfast', 'consignment_id' => 'SF-42',
            'tracking_url' => 'https://steadfast.com.bd/t/SF123', 'status' => 'picked_up'])
        ->and(array_keys($s['events'][0]))->toBe(['status', 'occurred_at'])
        ->and(array_column($s['events'], 'status'))->toBe(['pending', 'picked_up']);
    $json = json_encode($customer);
    expect($json)->not->toContain('Call the guard first')->not->toContain('Rider Karim')->not->toContain('actor');

    // The guest tracking view is the same customer view.
    $tracked = cartCall('POST', '/orders/track', [], ['order_number' => $order['order_number'], 'phone' => '01822334455'])->assertOk()->json('data');
    expect($tracked['shipments'])->toBe($customer['shipments'])->and($tracked['display_status'])->toBe('Shipped');

    // The list row knows the order can no longer be cancelled.
    expect(cartCall('GET', '/orders', $headers)->assertOk()->json('data.0'))->toMatchArray(['display_status' => 'Shipped', 'can_cancel' => false]);

    $admin = adminOrder($order['id']);
    expect($admin['shipments'][0])->toMatchArray(['courier' => 'manual', 'note' => 'Call the guard first', 'status' => 'picked_up'])
        ->and($admin['shipments'][0]['events'][1])->toMatchArray(['status' => 'picked_up', 'message' => 'Rider Karim took it'])
        ->and($admin['shipments'][0]['items'][0]['quantity'])->toBe(1)
        ->and($admin['can_cancel'])->toBeFalse()
        ->and(collect($admin['history'])->where('machine', 'shipment')->pluck('actor_type')->unique()->values()->all())->toBe(['staff']);
});
