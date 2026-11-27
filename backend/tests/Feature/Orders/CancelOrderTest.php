<?php

require_once __DIR__.'/OrderHelpers.php';

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderCancellation;
use App\Modules\Orders\Events\OrderCancelled;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

/*
| ORD-05: cancellation by the customer, a guest (order number + phone) and staff, through one Action.
*/

it('cancels for the owner: status, stock back, payment cancelled, history, event', function () {
    [$a, $b] = stockedVariants([10, 5]);
    [$customer, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 3, $b => 2]);
    expect(availableOf($a))->toBe(7)->and(availableOf($b))->toBe(3);

    Event::fake([OrderCancelled::class]);
    $res = cancelAsOwner($headers, $order['id'], 'Ordered by mistake')->assertOk();

    expect($res->json('data'))->toMatchArray(['status' => 'cancelled', 'display_status' => 'Cancelled', 'cancel_reason' => 'Ordered by mistake', 'can_cancel' => false])
        ->and($res->json('data.payment.status'))->toBe('cancelled')
        ->and($res->json('data.payment_status'))->toBe('cancelled')
        ->and($res->json('data.timeline'))->toHaveCount(2)
        ->and($res->json('data.timeline.1.display_status'))->toBe('Cancelled')
        ->and(availableOf($a))->toBe(10)->and(availableOf($b))->toBe(5)
        ->and(DB::table('stock_reservations')->pluck('status')->unique()->all())->toBe(['released'])
        ->and(DB::table('stock_movements')->where('type', 'release')->count())->toBe(2)
        ->and(DB::table('orders')->value('cancelled_at'))->not->toBeNull()
        ->and(DB::table('vendor_orders')->value('status'))->toBe('cancelled')
        ->and(DB::table('payments')->value('status'))->toBe('cancelled')
        ->and(DB::table('order_status_history')->where('machine', 'order')->orderByDesc('id')->first())
        ->toMatchArray(['to_status' => 'cancelled', 'from_status' => 'pending_confirmation', 'actor_type' => 'customer', 'actor_id' => $customer->id, 'note' => 'Ordered by mistake'])
        ->and(DB::table('order_status_history')->where('machine', 'payment')->orderByDesc('id')->value('to_status'))->toBe('cancelled')
        ->and(DB::table('audit_logs')->where('action', 'order.status_changed')->count())->toBe(1);
    Event::assertDispatchedTimes(OrderCancelled::class, 1);
    assertStockConsistent();
});

it('is idempotent: cancelling twice (even with different keys) returns stock exactly once', function () {
    [$a] = stockedVariants([10]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 4]);

    Event::fake([OrderCancelled::class]);
    cancelAsOwner($headers, $order['id'])->assertOk();
    $second = cancelAsOwner($headers, $order['id'], 'Again please')->assertOk();

    expect($second->json('data.status'))->toBe('cancelled')
        ->and($second->json('data.cancel_reason'))->toBe('Changed my mind')   // the first cancellation stands
        ->and(availableOf($a))->toBe(10)
        ->and(DB::table('inventories')->value('reserved'))->toBe(0)
        ->and(DB::table('stock_movements')->where('type', 'release')->count())->toBe(1)
        ->and(DB::table('order_status_history')->where('machine', 'order')->where('to_status', 'cancelled')->count())->toBe(1)
        ->and(DB::table('audit_logs')->where('action', 'order.status_changed')->count())->toBe(1);
    Event::assertDispatchedTimes(OrderCancelled::class, 1);
    assertStockConsistent();

    // The contract itself, called directly, repeats harmlessly too.
    $cancellation = app(OrderCancellation::class);
    expect($cancellation->cancel($order['id'], Actor::system(), 'again'))->toBeFalse()
        ->and($cancellation->cancelIfUnpaid($order['id'], 'again'))->toBeFalse()
        ->and(availableOf($a))->toBe(10);
    assertStockConsistent();
});

it('replays the same Idempotency-Key and requires one', function () {
    [$a] = stockedVariants([10]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 1]);

    $first = cancelAsOwner($headers, $order['id'], 'Changed my mind', 'key-1')->assertOk();
    $replay = cancelAsOwner($headers, $order['id'], 'Changed my mind', 'key-1')->assertOk()->assertHeader('Idempotent-Replayed', 'true');
    expect($replay->json())->toBe($first->json());

    cartCall('POST', "/orders/{$order['id']}/cancel", $headers, ['reason' => 'x y z'])->assertStatus(400)->assertJsonPath('code', 'IDEMPOTENCY_KEY_REQUIRED');
});

it('refuses another customer\'s order with 404 and changes nothing', function () {
    [$a] = stockedVariants([10]);
    [, $aliceH] = customerWithToken('8801711000001');
    [, $bobH] = customerWithToken('8801711000002');
    $order = placedOrder($aliceH, [$a => 2]);

    cancelAsOwner($bobH, $order['id'])->assertStatus(404)->assertJsonPath('code', 'NOT_FOUND');
    cartCall('POST', "/orders/{$order['id']}/cancel", ['Idempotency-Key' => 'k-anon'], ['reason' => 'nope nope'])->assertStatus(401);

    expect(DB::table('orders')->value('status'))->toBe('pending_confirmation')->and(availableOf($a))->toBe(8);
});

it('requires a reason', function () {
    [$a] = stockedVariants([10]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 1]);

    cartCall('POST', "/orders/{$order['id']}/cancel", $headers + ['Idempotency-Key' => 'k-1'], [])->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
    cartCall('POST', "/orders/{$order['id']}/cancel", $headers + ['Idempotency-Key' => 'k-2'], ['reason' => 'ab'])->assertStatus(422);
    expect(DB::table('orders')->value('status'))->toBe('pending_confirmation');
});

it('lets a guest cancel with the order number and phone, with the same generic failure as tracking', function () {
    [$a] = stockedVariants([10]);
    $order = placedOrder(asGuest(), [$a => 3]);
    $call = fn (array $body, string $key) => cartCall('POST', '/orders/cancel', ['Idempotency-Key' => $key], $body);

    $wrong = $call(['order_number' => $order['order_number'], 'phone' => '01999999999', 'reason' => 'Not needed'], 'k-1')->assertStatus(404);
    expect($wrong->json('code'))->toBe('NOT_FOUND')->and(availableOf($a))->toBe(7);

    $ok = $call(['order_number' => $order['order_number'], 'phone' => '01822334455', 'reason' => 'Not needed'], 'k-2')->assertOk();
    expect($ok->json('data.status'))->toBe('cancelled')
        ->and(availableOf($a))->toBe(10)
        ->and(DB::table('order_status_history')->where('to_status', 'cancelled')->where('machine', 'order')->first())->toMatchArray(['actor_type' => 'customer', 'actor_id' => null]);
    assertStockConsistent();
});

it('allows cancelling a confirmed or processing order but not a completed one', function () {
    [$a] = stockedVariants([20]);
    [, $headers] = customerWithToken();
    $one = placedOrder($headers, [$a => 1]);
    $two = placedOrder($headers, [$a => 1]);
    $three = placedOrder($headers, [$a => 1]);
    DB::table('orders')->where('public_id', $two['id'])->update(['status' => 'processing']);
    DB::table('orders')->where('public_id', $three['id'])->update(['status' => 'completed']);
    DB::table('orders')->where('public_id', $one['id'])->update(['status' => 'confirmed']);

    cancelAsOwner($headers, $one['id'])->assertOk()->assertJsonPath('data.status', 'cancelled');
    cancelAsOwner($headers, $two['id'])->assertOk()->assertJsonPath('data.status', 'cancelled');
    cancelAsOwner($headers, $three['id'])->assertStatus(409)->assertJsonPath('code', 'ORDER_NOT_CANCELLABLE');

    expect(DB::table('orders')->where('public_id', $three['id'])->value('status'))->toBe('completed')
        ->and(availableOf($a))->toBe(19);   // 3 reserved, 2 given back: the completed order still holds 1
});

it('leaves a paid payment for the refund flow: the order is cancelled and the payment untouched', function () {
    [$a] = stockedVariants([10]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 1]);
    DB::table('payments')->update(['status' => 'paid', 'paid_at' => now()]);

    Event::fake([OrderCancelled::class]);
    cancelAsOwner($headers, $order['id'])->assertOk();

    expect(DB::table('payments')->value('status'))->toBe('paid')->and(DB::table('orders')->value('status'))->toBe('cancelled');
    Event::assertDispatched(OrderCancelled::class);
});
