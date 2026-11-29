<?php

require_once __DIR__.'/ReturnHelpers.php';

use App\Modules\Returns\Events\ReturnRequested;
use App\Platform\Settings\Settings;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;

it('lists the reason codes in both languages', function () {
    $reasons = cartCall('GET', '/returns/reasons')->assertOk()->json('data');

    expect(array_column($reasons, 'code'))->toBe(['damaged', 'defective', 'wrong_item', 'wrong_size', 'not_as_described'])
        ->and($reasons[0])->toHaveKeys(['label_en', 'label_bn']);
});

it('lets the customer return delivered units within the window, with the refund computed from the snapshot', function () {
    Event::fake([ReturnRequested::class]);
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 2]);
    $item = $order['items'][0];

    expect($order['return_eligible_until'])->not->toBeNull()
        ->and($item['returnable_quantity'])->toBe(2);

    $res = requestReturn($headers, $order['id'], returnBody([[$item['id'], 1]]))->assertCreated();

    expect($res->json('data'))->toMatchArray(['status' => 'requested'])
        ->and($res->json('data.return_number'))->toStartWith('RET-')
        ->and($res->json('data.order.id'))->toBe($order['id'])
        ->and($res->json('data.items.0.refund_amount.amount'))->toBe(100000)
        ->and($res->json('data.refund_total.amount'))->toBe(100000)
        ->and($res->json('data.delivery_refund.amount'))->toBe(0)
        ->and($res->json('data.refund_preference.account_number'))->toBe('8801711223344')
        ->and(DB::table('order_status_history')->where('machine', 'return')->value('to_status'))->toBe('requested');

    Event::assertDispatched(ReturnRequested::class);

    $after = customerOrder($headers, $order['id']);
    expect($after['items'][0]['returnable_quantity'])->toBe(1)
        ->and($after['display_status'])->toBe('Return Requested');

    // The customer's list and detail.
    expect(cartCall('GET', '/returns', $headers)->assertOk()->json('data.0.id'))->toBe($res->json('data.id'));
    cartCall('GET', '/returns/'.$res->json('data.id'), $headers)->assertOk();
});

it('refuses a return of an order that is not delivered', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = confirmedOrder([$v => 1]);
    $itemId = DB::table('order_items')->value('id');

    requestReturn($headers, $order['id'], returnBody([[$itemId, 1]]))->assertStatus(422)->assertJsonPath('code', 'ORDER_NOT_DELIVERED');
    expect(customerOrder($headers, $order['id'])['return_eligible_until'])->toBeNull();
});

it('closes the window after return_window_days from delivery', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 1]);
    Settings::set('return_window_days', 3);

    $this->travel(4)->days();

    requestReturn($headers, $order['id'], returnBody([[$order['items'][0]['id'], 1]]))
        ->assertStatus(422)->assertJsonPath('code', 'RETURN_WINDOW_CLOSED');
    expect(customerOrder($headers, $order['id'])['items'][0]['returnable_quantity'])->toBe(0);
});

it('refuses more than delivered minus what open returns hold, also on a sequential double submit', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 2]);
    $itemId = $order['items'][0]['id'];

    requestReturn($headers, $order['id'], returnBody([[$itemId, 3]]))->assertStatus(422)
        ->assertJsonPath('code', 'RETURN_QUANTITY_EXCEEDED')->assertJsonPath('errors.items.0.returnable', 2);

    requestReturn($headers, $order['id'], returnBody([[$itemId, 2]]))->assertCreated();
    // The same request again with a new key: the first return holds both units.
    requestReturn($headers, $order['id'], returnBody([[$itemId, 2]]))->assertStatus(422)->assertJsonPath('code', 'RETURN_QUANTITY_EXCEEDED');

    expect(DB::table('returns')->count())->toBe(1);
});

it('replays the same Idempotency-Key instead of creating a second return', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 2]);
    $key = (string) Str::uuid();
    $body = returnBody([[$order['items'][0]['id'], 1]]);

    $first = requestReturn($headers, $order['id'], $body, $key)->assertCreated();
    $second = requestReturn($headers, $order['id'], $body, $key)->assertCreated();

    expect($second->json('data.id'))->toBe($first->json('data.id'))
        ->and($second->headers->get('Idempotent-Replayed'))->toBe('true')
        ->and(DB::table('returns')->count())->toBe(1);
});

it('frees the units again when a return is rejected', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 1]);
    $itemId = $order['items'][0]['id'];
    $id = requestReturn($headers, $order['id'], returnBody([[$itemId, 1]]))->json('data.id');

    returnAction($id, 'reject', [])->assertStatus(422);
    returnAction($id, 'reject', ['reason' => 'Item shows signs of use'])->assertOk()
        ->assertJsonPath('data.status', 'rejected')->assertJsonPath('data.review_note', 'Item shows signs of use');

    expect(customerOrder($headers, $order['id'])['items'][0]['returnable_quantity'])->toBe(1);
    requestReturn($headers, $order['id'], returnBody([[$itemId, 1]]))->assertCreated();
});

it('validates lines, reasons and the refund account', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 1]);
    $itemId = $order['items'][0]['id'];

    requestReturn($headers, $order['id'], returnBody([[$itemId, 1, 'changed_mind']]))->assertStatus(422)->assertJsonValidationErrors('items.0.reason_code', 'errors');
    requestReturn($headers, $order['id'], returnBody([[$itemId, 1]], ['refund_account_number' => '12345']))->assertStatus(422)->assertJsonValidationErrors('refund_account_number', 'errors');
    requestReturn($headers, $order['id'], returnBody([[$itemId, 1]], ['refund_method' => 'bank', 'refund_account_number' => '1234567890']))->assertStatus(422)
        ->assertJsonValidationErrors(['refund_account_name', 'refund_bank_name'], 'errors');
    requestReturn($headers, $order['id'], returnBody([[999999, 1]]))->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
    requestReturn($headers, $order['id'], returnBody([[$itemId, 1]], ['images' => ['return/2026/11/not-uploaded.jpg']]))->assertStatus(422)->assertJsonValidationErrors('images.0', 'errors');
});

it('keeps another customer away from the order and the return', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 1]);
    $id = requestReturn($headers, $order['id'], returnBody([[$order['items'][0]['id'], 1]]))->json('data.id');
    [, $other] = customerWithToken('8801899887766');

    requestReturn($other, $order['id'], returnBody([[$order['items'][0]['id'], 1]]))->assertNotFound();
    cartCall('GET', "/returns/{$id}", $other)->assertNotFound();
    cartCall('GET', '/returns')->assertUnauthorized();
});

it('lets a guest return with the order number and phone', function () {
    [$v] = stockedVariants([5]);
    [$order] = deliveredOrder([$v => 1]);
    $body = returnBody([[$order['items'][0]['id'], 1]]);

    cartCall('POST', '/orders/returns', ['Idempotency-Key' => (string) Str::uuid()], $body + ['order_number' => $order['order_number'], 'phone' => '01799999999'])->assertNotFound();
    cartCall('POST', '/orders/returns', ['Idempotency-Key' => (string) Str::uuid()], $body + ['order_number' => $order['order_number'], 'phone' => '01822334455'])
        ->assertCreated()->assertJsonPath('data.status', 'requested');
    expect(DB::table('returns')->value('customer_id'))->not->toBeNull();   // the order's owner, even when asked as a guest
});

it('walks approve -> receive with resellable stock back and damaged recorded', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 3]);
    $before = stockOf($v);
    $return = requestReturn($headers, $order['id'], returnBody([[$order['items'][0]['id'], 3]]))->json('data');

    // Not before approval.
    returnAction($return['id'], 'receive', ['items' => [['id' => $return['items'][0]['id'], 'resellable_quantity' => 2, 'damaged_quantity' => 1]]])
        ->assertStatus(409)->assertJsonPath('code', 'INVALID_STATUS_TRANSITION');

    returnAction($return['id'], 'approve', ['note' => 'Send it back'])->assertOk()->assertJsonPath('data.status', 'approved');
    returnAction($return['id'], 'receive', ['items' => [['id' => $return['items'][0]['id'], 'resellable_quantity' => 3, 'damaged_quantity' => 1]]])
        ->assertStatus(422);

    $received = returnAction($return['id'], 'receive', ['items' => [['id' => $return['items'][0]['id'], 'resellable_quantity' => 2, 'damaged_quantity' => 1]]])
        ->assertOk()->json('data');

    expect($received['status'])->toBe('received')
        ->and($received['items'][0])->toMatchArray(['received_quantity' => 3, 'resellable_quantity' => 2, 'damaged_quantity' => 1])
        ->and($received['refund_total']['amount'])->toBe(300000)
        ->and(stockOf($v)['on_hand'])->toBe($before['on_hand'] + 2)
        ->and(DB::table('stock_movements')->where('type', 'return')->where('reference_type', 'return')->sum('on_hand_delta'))->toEqual(2)
        ->and(DB::table('stock_movements')->where('type', 'damage')->value('note'))->toStartWith('damaged: 1')
        ->and(DB::table('order_items')->value('returned_quantity'))->toBe(3)
        ->and(customerOrder($headers, $order['id'])['display_status'])->toBe('Returned');
    assertStockConsistent();

    // Receiving twice does nothing more.
    returnAction($return['id'], 'receive', ['items' => [['id' => $return['items'][0]['id'], 'resellable_quantity' => 1, 'damaged_quantity' => 0]]])->assertStatus(409);
    expect(stockOf($v)['on_hand'])->toBe($before['on_hand'] + 2);
});

it('cancels an open return and refuses to cancel a received one', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 2]);
    $id = requestReturn($headers, $order['id'], returnBody([[$order['items'][0]['id'], 1]]))->json('data.id');

    returnAction($id, 'cancel', ['note' => 'Customer kept it'])->assertOk()->assertJsonPath('data.status', 'cancelled');
    returnAction($id, 'approve')->assertStatus(409);

    $received = receivedReturn($headers, $order, [[$order['items'][0]['id'], 1]]);
    returnAction($received['id'], 'cancel')->assertStatus(409);
});

it('lists and filters returns for staff, and guards every admin route by permission', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 2]);
    $id = requestReturn($headers, $order['id'], returnBody([[$order['items'][0]['id'], 1]]))->json('data.id');

    $list = adminJson('GET', '/returns?status=requested&q='.$order['order_number'], [], [], 'customer-support')->assertOk();
    expect($list->json('data.0.id'))->toBe($id)->and($list->json('data.0.item_count'))->toBe(1);
    expect(adminJson('GET', '/returns?status=approved', [], [], 'customer-support')->json('data'))->toBe([]);
    expect(adminJson('GET', '/returns?q=2233', [], [], 'customer-support')->json('data.0.id'))->toBe($id);
    adminJson('GET', "/returns/{$id}", [], [], 'customer-support')->assertOk()->assertJsonPath('data.next_statuses', ['approved', 'rejected', 'cancelled']);

    adminJson('GET', '/returns', [], [], 'delivery-manager')->assertForbidden();
    returnAction($id, 'approve', [], 'customer-support')->assertForbidden();
    returnAction($id, 'refund', ['method' => 'cash'], 'order-manager')->assertForbidden();
});

it('refunds the delivery charge on a full damaged return only when the setting is on', function () {
    Settings::set('refund_delivery_charge_on_full_return', true);
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 1]);   // ৳1,000 + ৳60 delivery
    expect($order['delivery_charge']['amount'])->toBe(6000);

    $received = receivedReturn($headers, $order, [[$order['items'][0]['id'], 1, 'damaged']], damaged: true);

    expect($received['delivery_refund']['amount'])->toBe(6000)
        ->and($received['refund_total']['amount'])->toBe(106000);
});

it('does not refund the delivery charge by default', function () {
    [$v] = stockedVariants([5]);
    [$order, $headers] = deliveredOrder([$v => 1]);

    $received = receivedReturn($headers, $order, [[$order['items'][0]['id'], 1, 'damaged']], damaged: true);

    expect($received['delivery_refund']['amount'])->toBe(0)->and($received['refund_total']['amount'])->toBe(100000);
});
