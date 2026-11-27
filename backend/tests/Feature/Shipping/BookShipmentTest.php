<?php

require_once __DIR__.'/ShippingHelpers.php';

use Illuminate\Support\Facades\DB;

/*
| SHP-11: POST /admin/orders/{id}/shipments, its guards and idempotency.
*/

it('books from a processing order without another order transition', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 1]);
    adminJson('POST', "/orders/{$order['id']}/process", [], [], 'order-manager')->assertOk();

    bookShipment($order['id'])->assertCreated()->assertJsonPath('data.order.status', 'processing');
    expect(DB::table('order_status_history')->where('machine', 'order')->where('to_status', 'processing')->count())->toBe(1);
});

it('moves a confirmed order to processing when the parcel is booked', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 1]);

    bookShipment($order['id'])->assertCreated();
    expect(DB::table('order_status_history')->where('machine', 'order')->orderByDesc('id')->first())
        ->toMatchArray(['from_status' => 'confirmed', 'to_status' => 'processing', 'actor_type' => 'staff', 'note' => 'Shipment booked'])
        ->and(DB::table('vendor_orders')->value('status'))->toBe('processing');
});

it('refuses to ship an order that is not confirmed or processing', function () {
    [$a] = stockedVariants([10]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 1]);   // pending_confirmation

    bookShipment($order['id'])->assertStatus(409)->assertJsonPath('code', 'ORDER_NOT_SHIPPABLE')
        ->assertJsonPath('errors.status', 'pending_confirmation');

    cancelAsOwner($headers, $order['id'])->assertOk();
    bookShipment($order['id'])->assertStatus(409)->assertJsonPath('errors.status', 'cancelled');
    expect(DB::table('shipments')->count())->toBe(0);

    bookShipment('01ARZ3NDEKTSV4RRFFQ69G5FAV')->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');
});

it('allows one live shipment per order', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 1]);
    $first = bookedShipment($order['id']);

    bookShipment($order['id'])->assertStatus(409)->assertJsonPath('code', 'SHIPMENT_ALREADY_EXISTS')->assertJsonPath('errors.shipment_id', $first);
    expect(DB::table('shipments')->count())->toBe(1);
});

it('defaults the COD amount to what is due, accepts less, refuses more', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 1]);
    $due = $order['grand_total']['amount'];

    bookShipment($order['id'], ['cod_amount' => ['amount' => $due + 1, 'currency' => 'BDT']])
        ->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED')->assertJsonValidationErrors(['cod_amount'], 'errors');
    bookShipment($order['id'], ['cod_amount' => ['amount' => 50000, 'currency' => 'USD']])->assertStatus(422);
    expect(DB::table('shipments')->count())->toBe(0)->and(DB::table('orders')->value('status'))->toBe('confirmed');   // rolled back

    $res = bookShipment($order['id'], ['cod_amount' => ['amount' => $due - 6000, 'currency' => 'BDT']])->assertCreated();
    expect($res->json('data.cod_amount'))->toBe(['amount' => $due - 6000, 'currency' => 'BDT']);
});

it('collects nothing on a prepaid order and leaves its payment alone on delivery', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 1]);
    DB::table('payments')->update(['status' => 'paid', 'paid_at' => now()]);   // as an online payment would be

    $shipmentId = bookShipment($order['id'])->assertCreated()->assertJsonPath('data.cod_amount', ['amount' => 0, 'currency' => 'BDT'])->json('data.id');
    bookShipment($order['id'], ['cod_amount' => ['amount' => 1, 'currency' => 'BDT']])->assertStatus(409);   // one live shipment anyway

    moveShipment($shipmentId, 'picked-up')->assertOk();
    moveShipment($shipmentId, 'returned')->assertOk();
    expect(DB::table('payments')->value('status'))->toBe('paid')
        ->and(DB::table('order_status_history')->where('machine', 'payment')->count())->toBe(1);   // only its creation
});

it('validates the body', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 1]);

    bookShipment($order['id'], ['courier' => 'steadfast'])->assertStatus(422)->assertJsonValidationErrors(['courier'], 'errors');
    bookShipment($order['id'], ['tracking_url' => 'not a url'])->assertStatus(422)->assertJsonValidationErrors(['tracking_url'], 'errors');
    adminJson('POST', "/orders/{$order['id']}/shipments", [], ['Idempotency-Key' => 'k-empty'])
        ->assertStatus(422)->assertJsonValidationErrors(['courier_name', 'consignment_id'], 'errors');
});

it('refuses a consignment id already recorded for the same courier', function () {
    [$a] = stockedVariants([10]);
    [$one] = confirmedOrder([$a => 1], '8801711000001');
    [$two] = confirmedOrder([$a => 1], '8801711000002');

    bookShipment($one['id'], ['consignment_id' => 'SF-1'])->assertCreated();
    bookShipment($two['id'], ['consignment_id' => 'SF-1'])->assertStatus(422)->assertJsonValidationErrors(['consignment_id'], 'errors');
    bookShipment($two['id'], ['consignment_id' => 'SF-1', 'courier_name' => 'Pathao'])->assertCreated();   // another courier's numbering
    expect(DB::table('orders')->where('public_id', $two['id'])->value('status'))->toBe('processing');
});

it('requires an Idempotency-Key and replays the first response', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 1]);

    $first = bookShipment($order['id'], ['consignment_id' => 'SF-9'], 'book-1')->assertCreated();
    $replay = bookShipment($order['id'], ['consignment_id' => 'SF-9'], 'book-1')->assertCreated()->assertHeader('Idempotent-Replayed', 'true');
    expect($replay->json())->toBe($first->json())->and(DB::table('shipments')->count())->toBe(1);

    adminJson('POST', "/orders/{$order['id']}/shipments", ['courier_name' => 'X', 'consignment_id' => 'Y'])
        ->assertStatus(400)->assertJsonPath('code', 'IDEMPOTENCY_KEY_REQUIRED');
});
