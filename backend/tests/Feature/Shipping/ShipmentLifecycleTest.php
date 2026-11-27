<?php

require_once __DIR__.'/ShippingHelpers.php';

use App\Modules\Orders\Listeners\CompleteOrderWhenShipmentsSettle;
use App\Modules\Payments\Listeners\SettleCodOnShipmentOutcome;
use App\Modules\Shipping\Events\ShipmentDelivered;
use App\Modules\Shipping\Events\ShipmentDispatched;
use App\Modules\Shipping\Events\ShipmentOutForDelivery;
use App\Modules\Shipping\Events\ShipmentReturned;
use App\Modules\Shipping\Events\ShipmentStatusChanged;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

/*
| SHP-01, SHP-11, SHP-07, PAY-09: a manual shipment moved by hand, and what each move does to stock,
| the COD payment and the order.
*/

it('runs the happy path: book, pick up, deliver; stock deducted once, COD paid, order completed', function () {
    [$a, $b] = stockedVariants([10, 5]);
    [$order, $headers] = confirmedOrder([$a => 3, $b => 1]);
    expect(stockOf($a))->toBe(['on_hand' => 10, 'reserved' => 3]);

    $booked = bookShipment($order['id'], ['consignment_id' => 'SF-1001', 'note' => 'Fragile, packed twice'])->assertCreated();
    $shipmentId = $booked->json('data.id');
    expect($booked->json('message'))->toBe('Shipment created')
        ->and($booked->json('data'))->toMatchArray([
            'courier' => 'manual', 'courier_name' => 'Steadfast', 'consignment_id' => 'SF-1001',
            'tracking_url' => 'https://steadfast.com.bd/t/SF123', 'status' => 'pending', 'note' => 'Fragile, packed twice',
            'cod_amount' => $order['grand_total'],
        ])
        ->and($booked->json('data.order'))->toBe(['id' => $order['id'], 'order_number' => $order['order_number'], 'status' => 'processing'])
        ->and($booked->json('data.items'))->toHaveCount(2)
        ->and(array_sum(array_column($booked->json('data.items'), 'quantity')))->toBe(4)
        ->and(stockOf($a))->toBe(['on_hand' => 10, 'reserved' => 3]);   // booking does not touch stock

    $view = customerOrder($headers, $order['id']);
    expect($view['status'])->toBe('processing')->and($view['display_status'])->toBe('Ready to Ship')->and($view['can_cancel'])->toBeTrue();

    $picked = moveShipment($shipmentId, 'picked-up')->assertOk();
    expect($picked->json('data.status'))->toBe('picked_up')->and($picked->json('data.picked_up_at'))->not->toBeNull()
        ->and(stockOf($a))->toBe(['on_hand' => 7, 'reserved' => 0])
        ->and(stockOf($b))->toBe(['on_hand' => 4, 'reserved' => 0])
        ->and(DB::table('stock_reservations')->pluck('status')->unique()->all())->toBe(['committed'])
        ->and(DB::table('stock_movements')->where('type', 'sale')->count())->toBe(2);
    expect(customerOrder($headers, $order['id']))->toMatchArray(['display_status' => 'Shipped', 'can_cancel' => false]);

    moveShipment($shipmentId, 'out-for-delivery')->assertOk();
    expect(customerOrder($headers, $order['id'])['display_status'])->toBe('Out for Delivery');

    $delivered = moveShipment($shipmentId, 'delivered', 'Handed to the customer')->assertOk();
    expect($delivered->json('data'))->toMatchArray(['status' => 'delivered'])
        ->and($delivered->json('data.order.status'))->toBe('completed')
        ->and($delivered->json('data.delivered_at'))->not->toBeNull();

    $final = customerOrder($headers, $order['id']);
    expect($final)->toMatchArray(['status' => 'completed', 'display_status' => 'Delivered', 'payment_status' => 'paid', 'can_cancel' => false])
        ->and($final['payment']['status'])->toBe('paid')
        ->and(DB::table('payments')->value('paid_at'))->not->toBeNull()
        ->and(array_column($final['timeline'], 'display_status'))
        ->toBe(['Pending Confirmation', 'Confirmed', 'Processing', 'Ready to Ship', 'Shipped', 'Out for Delivery', 'Delivered'])
        ->and(stockOf($a))->toBe(['on_hand' => 7, 'reserved' => 0])
        ->and(DB::table('shipment_tracking_events')->pluck('status')->all())->toBe(['pending', 'picked_up', 'out_for_delivery', 'delivered'])
        ->and(DB::table('order_status_history')->where('machine', 'shipment')->pluck('to_status')->all())->toBe(['pending', 'picked_up', 'out_for_delivery', 'delivered'])
        ->and(DB::table('order_status_history')->where('machine', 'shipment')->where('to_status', 'delivered')->first())
        ->toMatchArray(['from_status' => 'out_for_delivery', 'actor_type' => 'staff', 'note' => null])
        ->and(DB::table('order_status_history')->where('machine', 'order')->orderByDesc('id')->first())
        ->toMatchArray(['from_status' => 'processing', 'to_status' => 'completed', 'actor_type' => 'system'])
        ->and(DB::table('order_status_history')->where('machine', 'payment')->orderByDesc('id')->first())
        ->toMatchArray(['from_status' => 'pending', 'to_status' => 'paid', 'actor_type' => 'staff'])
        ->and(DB::table('audit_logs')->where('action', 'shipment.created')->count())->toBe(1)
        ->and(DB::table('audit_logs')->where('action', 'shipment.status_changed')->count())->toBe(3);
    assertStockConsistent();
});

it('runs the return path: returned to merchant restocks once, cancels the COD payment and completes the order', function () {
    [$a] = stockedVariants([10]);
    [$order, $headers] = confirmedOrder([$a => 3]);
    $shipmentId = bookedShipment($order['id']);

    moveShipment($shipmentId, 'picked-up')->assertOk();
    expect(stockOf($a))->toBe(['on_hand' => 7, 'reserved' => 0]);

    $returned = moveShipment($shipmentId, 'returned', 'Customer refused the parcel')->assertOk();
    expect($returned->json('data'))->toMatchArray(['status' => 'returned_to_merchant'])
        ->and($returned->json('data.returned_at'))->not->toBeNull()
        ->and($returned->json('data.order.status'))->toBe('completed');

    // Repeated: nothing happens twice.
    moveShipment($shipmentId, 'returned')->assertOk()->assertJsonPath('message', 'Shipment already in that status');

    $view = customerOrder($headers, $order['id']);
    expect($view)->toMatchArray(['status' => 'completed', 'display_status' => 'Returned', 'payment_status' => 'cancelled'])
        ->and(stockOf($a))->toBe(['on_hand' => 10, 'reserved' => 0])
        ->and(DB::table('stock_movements')->where('type', 'return')->get(['on_hand_delta', 'reference_type', 'reference_id'])->map(fn ($r) => (array) $r)->all())
        ->toBe([['on_hand_delta' => 3, 'reference_type' => 'shipment', 'reference_id' => $shipmentId]])
        ->and(DB::table('order_status_history')->where('machine', 'payment')->where('to_status', 'cancelled')->count())->toBe(1)
        ->and(DB::table('order_status_history')->where('machine', 'order')->where('to_status', 'completed')->count())->toBe(1)
        ->and(DB::table('shipment_tracking_events')->where('status', 'returned_to_merchant')->value('message'))->toBe('Customer refused the parcel');
    assertStockConsistent();
});

it('changes nothing twice when a transition request is repeated', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 2]);
    $shipmentId = bookedShipment($order['id']);

    Event::fake([ShipmentDispatched::class, ShipmentDelivered::class, ShipmentStatusChanged::class]);
    moveShipment($shipmentId, 'picked-up')->assertOk()->assertJsonPath('message', 'Shipment updated');
    moveShipment($shipmentId, 'picked-up')->assertOk()->assertJsonPath('message', 'Shipment already in that status');
    moveShipment($shipmentId, 'delivered')->assertOk();
    moveShipment($shipmentId, 'delivered')->assertOk();

    expect(stockOf($a))->toBe(['on_hand' => 8, 'reserved' => 0])
        ->and(DB::table('stock_movements')->where('type', 'sale')->count())->toBe(1)
        ->and(DB::table('shipment_tracking_events')->count())->toBe(3)
        ->and(DB::table('order_status_history')->where('machine', 'shipment')->count())->toBe(3)
        ->and(DB::table('audit_logs')->where('action', 'shipment.status_changed')->count())->toBe(2);
    Event::assertDispatchedTimes(ShipmentDispatched::class, 1);
    Event::assertDispatchedTimes(ShipmentDelivered::class, 1);
    Event::assertDispatchedTimes(ShipmentStatusChanged::class, 2);
    assertStockConsistent();
});

it('collects the COD payment exactly once even if the delivered event is replayed', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 1]);
    $shipmentId = bookedShipment($order['id']);
    moveShipment($shipmentId, 'picked-up')->assertOk();

    Event::fake([ShipmentDelivered::class]);
    moveShipment($shipmentId, 'delivered')->assertOk();
    $event = Event::dispatched(ShipmentDelivered::class)->first()[0];

    expect(DB::table('payments')->value('status'))->toBe('pending');   // the listeners were faked away

    // Deliver the same event to the real listeners twice (a queue retry, a duplicate): paid once, completed once.
    foreach ([1, 2] as $_) {
        app(SettleCodOnShipmentOutcome::class)->handle($event);
        app(CompleteOrderWhenShipmentsSettle::class)->handle($event);
    }

    expect(DB::table('payments')->value('status'))->toBe('paid')
        ->and(DB::table('order_status_history')->where('machine', 'payment')->where('to_status', 'paid')->count())->toBe(1)
        ->and(DB::table('orders')->value('status'))->toBe('completed')
        ->and(DB::table('order_status_history')->where('machine', 'order')->where('to_status', 'completed')->count())->toBe(1);
});

it('emits the shipment events after commit with the payload notifications rely on', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 1]);
    $shipmentId = bookedShipment($order['id'], ['courier_name' => 'Pathao', 'consignment_id' => 'PT-77', 'tracking_url' => 'https://pathao.com/t/PT-77']);
    $staffId = asRole('delivery-manager')->id;

    Event::fake([ShipmentDispatched::class, ShipmentOutForDelivery::class, ShipmentDelivered::class, ShipmentReturned::class]);
    moveShipment($shipmentId, 'picked-up')->assertOk();
    moveShipment($shipmentId, 'out-for-delivery')->assertOk();
    moveShipment($shipmentId, 'delivery-failed')->assertOk();
    moveShipment($shipmentId, 'out-for-delivery')->assertOk();   // reattempt
    moveShipment($shipmentId, 'delivered')->assertOk();

    Event::assertDispatchedTimes(ShipmentDispatched::class, 1);
    Event::assertDispatchedTimes(ShipmentOutForDelivery::class, 2);
    Event::assertDispatchedTimes(ShipmentDelivered::class, 1);
    Event::assertNotDispatched(ShipmentReturned::class);
    Event::assertDispatched(ShipmentDispatched::class, fn (ShipmentDispatched $e) => $e->orderId === DB::table('orders')->value('id')
        && $e->orderPublicId === $order['id'] && $e->orderNumber === $order['order_number']
        && $e->shipmentId === DB::table('shipments')->value('id') && $e->shipmentPublicId === $shipmentId
        && $e->courierCode === 'manual' && $e->courier === 'Pathao' && $e->trackingNumber === 'PT-77'
        && $e->trackingUrl === 'https://pathao.com/t/PT-77' && $e->fromStatus === 'pending' && $e->status === 'picked_up'
        && $e->codAmount === $order['grand_total']['amount'] && $e->actorType === 'staff' && $e->actorId === $staffId);
});

it('refuses illegal moves with INVALID_STATUS_TRANSITION and changes nothing', function () {
    [$a] = stockedVariants([10]);
    [$order] = confirmedOrder([$a => 2]);
    $shipmentId = bookedShipment($order['id']);

    moveShipment($shipmentId, 'delivered')->assertStatus(409)->assertJsonPath('code', 'INVALID_STATUS_TRANSITION')
        ->assertJsonPath('errors', ['from' => 'pending', 'to' => 'delivered']);
    moveShipment($shipmentId, 'returned')->assertStatus(409)->assertJsonPath('code', 'INVALID_STATUS_TRANSITION');
    moveShipment($shipmentId, 'out-for-delivery')->assertStatus(409);
    expect(stockOf($a))->toBe(['on_hand' => 10, 'reserved' => 2]);

    moveShipment($shipmentId, 'picked-up')->assertOk();
    moveShipment($shipmentId, 'cancel')->assertStatus(409)->assertJsonPath('errors', ['from' => 'picked_up', 'to' => 'cancelled']);
    moveShipment($shipmentId, 'pickup-requested')->assertStatus(409);
    moveShipment($shipmentId, 'delivered')->assertOk();
    moveShipment($shipmentId, 'returned')->assertStatus(409)->assertJsonPath('errors', ['from' => 'delivered', 'to' => 'returned_to_merchant']);
    moveShipment($shipmentId, 'delivery-failed')->assertStatus(409);

    expect(DB::table('shipments')->value('status'))->toBe('delivered')
        ->and(DB::table('stock_movements')->whereIn('type', ['return'])->count())->toBe(0)
        ->and(stockOf($a))->toBe(['on_hand' => 8, 'reserved' => 0]);
    assertStockConsistent();

    moveShipment('01ARZ3NDEKTSV4RRFFQ69G5FAV', 'picked-up')->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');
});

it('cancels a shipment before pickup and lets staff book another; the reservation stays', function () {
    [$a] = stockedVariants([10]);
    [$order, $headers] = confirmedOrder([$a => 2]);
    $first = bookedShipment($order['id']);

    moveShipment($first, 'pickup-requested')->assertOk();
    moveShipment($first, 'cancel', 'Courier could not come')->assertOk()->assertJsonPath('data.status', 'cancelled');
    expect(stockOf($a))->toBe(['on_hand' => 10, 'reserved' => 2])
        ->and(customerOrder($headers, $order['id']))->toMatchArray(['status' => 'processing', 'display_status' => 'Processing']);

    $second = bookedShipment($order['id']);
    moveShipment($second, 'picked-up')->assertOk();
    moveShipment($second, 'delivered')->assertOk();

    $view = customerOrder($headers, $order['id']);
    expect($view)->toMatchArray(['status' => 'completed', 'display_status' => 'Delivered', 'payment_status' => 'paid'])
        ->and(array_column($view['shipments'], 'status'))->toBe(['cancelled', 'delivered'])
        ->and(stockOf($a))->toBe(['on_hand' => 8, 'reserved' => 0]);
    assertStockConsistent();
});

it('records a failed delivery and a reattempt, shown as Shipped then Out for Delivery', function () {
    [$a] = stockedVariants([10]);
    [$order, $headers] = confirmedOrder([$a => 1]);
    $shipmentId = bookedShipment($order['id']);

    moveShipment($shipmentId, 'picked-up')->assertOk();
    moveShipment($shipmentId, 'in-transit')->assertOk();
    moveShipment($shipmentId, 'out-for-delivery')->assertOk();
    moveShipment($shipmentId, 'delivery-failed', 'Customer not reachable')->assertOk();
    expect(customerOrder($headers, $order['id'])['display_status'])->toBe('Shipped');

    moveShipment($shipmentId, 'out-for-delivery')->assertOk();
    expect(customerOrder($headers, $order['id'])['display_status'])->toBe('Out for Delivery')
        ->and(DB::table('payments')->value('status'))->toBe('pending')
        ->and(DB::table('orders')->value('status'))->toBe('processing');
});
