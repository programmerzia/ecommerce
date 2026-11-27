<?php

require_once __DIR__.'/OrderHelpers.php';

use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Orders\Events\OrderCancelled;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

/*
| ORD-05 gaps: a failing stock ledger rolls the whole cancellation back, and the cancellation matrix by status.
*/

/** Every row a cancellation can write, for "nothing changed" comparisons. */
function gapCancelFootprint(): array
{
    return [
        'status' => DB::table('orders')->value('status'),
        'cancel_reason' => DB::table('orders')->value('cancel_reason'),
        'cancelled_at' => DB::table('orders')->value('cancelled_at'),
        'vendor_status' => DB::table('vendor_orders')->value('status'),
        'order_history' => DB::table('order_status_history')->where('machine', 'order')->count(),
        'payment_history' => DB::table('order_status_history')->where('machine', 'payment')->count(),
        'payment' => DB::table('payments')->value('status'),
        'reservation_statuses' => DB::table('stock_reservations')->pluck('status')->sort()->values()->all(),
        'reserved' => (int) DB::table('inventories')->sum('reserved'),
        'audit_rows' => DB::table('audit_logs')->count(),
    ];
}

it('rolls the whole cancellation back when the stock ledger throws: no status, history, payment, reservation, audit or event', function () {
    [$a] = stockedVariants([10]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 3]);
    $before = gapCancelFootprint();
    expect($before['status'])->toBe('pending_confirmation')->and($before['reserved'])->toBe(3);

    $this->mock(StockLedger::class, function ($mock) {
        $mock->shouldReceive('release')->andThrow(new RuntimeException('ledger unavailable'));
    });
    Event::fake([OrderCancelled::class]);

    cancelAsOwner($headers, $order['id'], 'Ordered by mistake')->assertStatus(500);

    expect(gapCancelFootprint())->toBe($before);
    Event::assertNotDispatched(OrderCancelled::class);

    // Once the ledger is back, the same customer can cancel and everything is given back exactly once.
    app()->forgetInstance(StockLedger::class);
    cancelAsOwner($headers, $order['id'], 'Ordered by mistake')->assertOk()->assertJsonPath('data.status', 'cancelled');
    expect(availableOf($a))->toBe(10)->and(DB::table('payments')->value('status'))->toBe('cancelled');
    Event::assertDispatchedTimes(OrderCancelled::class, 1);
    assertStockConsistent();
});

it('cancels from each pre-dispatch status, giving stock back and cancelling the pending payment', function (string $status) {
    [$a] = stockedVariants([10]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 2]);
    DB::table('orders')->where('public_id', $order['id'])->update(['status' => $status]);
    DB::table('vendor_orders')->update(['status' => $status]);

    Event::fake([OrderCancelled::class]);
    cancelAsOwner($headers, $order['id'])->assertOk()->assertJsonPath('data.status', 'cancelled');

    expect(availableOf($a))->toBe(10)
        ->and(DB::table('payments')->value('status'))->toBe('cancelled')
        ->and(DB::table('orders')->value('status'))->toBe('cancelled');
    Event::assertDispatchedTimes(OrderCancelled::class, 1);
    assertStockConsistent();
})->with(['pending_confirmation', 'confirmed', 'processing']);

it('refuses a completed order with ORDER_NOT_CANCELLABLE and changes nothing', function () {
    [$a] = stockedVariants([10]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 2]);
    DB::table('orders')->where('public_id', $order['id'])->update(['status' => 'completed']);
    DB::table('vendor_orders')->update(['status' => 'completed']);
    $before = gapCancelFootprint();

    Event::fake([OrderCancelled::class]);
    cancelAsOwner($headers, $order['id'])->assertStatus(409)->assertJsonPath('code', 'ORDER_NOT_CANCELLABLE');

    expect(gapCancelFootprint())->toBe($before);
    Event::assertNotDispatched(OrderCancelled::class);
    assertStockConsistent();
});

it('treats cancelling an already cancelled order as a no-op that returns the order', function () {
    [$a] = stockedVariants([10]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 2]);
    cancelAsOwner($headers, $order['id'], 'Ordered by mistake')->assertOk();
    $before = gapCancelFootprint();

    Event::fake([OrderCancelled::class]);
    $again = cancelAsOwner($headers, $order['id'], 'Something else entirely')->assertOk();

    expect($again->json('data'))->toMatchArray(['id' => $order['id'], 'status' => 'cancelled', 'cancel_reason' => 'Ordered by mistake', 'can_cancel' => false])
        ->and(gapCancelFootprint())->toBe($before);
    Event::assertNotDispatched(OrderCancelled::class);
    assertStockConsistent();
});

it('answers a guest cancel with a wrong phone or a wrong number exactly as tracking does', function () {
    [$a] = stockedVariants([10]);
    $order = placedOrder(asGuest(), [$a => 3]);
    $cancel = fn (array $body, string $key) => cartCall('POST', '/orders/cancel', ['Idempotency-Key' => $key], $body + ['reason' => 'Not needed']);
    $track = fn (array $body) => cartCall('POST', '/orders/track', [], $body);

    $trackWrongPhone = $track(['order_number' => $order['order_number'], 'phone' => '01999999999'])->assertStatus(404);
    $cancelWrongPhone = $cancel(['order_number' => $order['order_number'], 'phone' => '01999999999'], 'k-1')->assertStatus(404);
    expect($cancelWrongPhone->json())->toBe($trackWrongPhone->json());

    $trackWrongNumber = $track(['order_number' => 'ORD-ZZZZZZZZ', 'phone' => '01822334455'])->assertStatus(404);
    $cancelWrongNumber = $cancel(['order_number' => 'ORD-ZZZZZZZZ', 'phone' => '01822334455'], 'k-2')->assertStatus(404);
    expect($cancelWrongNumber->json())->toBe($trackWrongNumber->json());

    expect(availableOf($a))->toBe(7)->and(DB::table('orders')->value('status'))->toBe('pending_confirmation');
});
