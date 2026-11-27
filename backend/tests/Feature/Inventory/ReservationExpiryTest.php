<?php

require_once __DIR__.'/../Orders/OrderHelpers.php';

use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Orders\Events\OrderCancelled;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

/*
| INV-04: `inventory:expire-reservations`. COD reservations never expire, so these orders are turned into
| unpaid online orders by hand: pending_payment, payment initiated, reservation with a set expires_at.
*/

/** Makes a placed COD order look like an unpaid online one whose reservation lapses at $expiresAt. */
function makeUnpaidOnline(string $orderPublicId, $expiresAt): void
{
    $id = DB::table('orders')->where('public_id', $orderPublicId)->value('id');
    DB::table('orders')->where('id', $id)->update(['status' => 'pending_payment']);
    DB::table('vendor_orders')->where('order_id', $id)->update(['status' => 'pending_payment']);
    DB::table('payments')->where('order_id', $id)->update(['status' => 'initiated']);
    DB::table('stock_reservations')->where('reference_id', $orderPublicId)->update(['expires_at' => $expiresAt]);
}

it('expires lapsed reservations, returns the stock and cancels the unpaid order', function () {
    [$a, $b] = stockedVariants([10, 5]);
    $order = placedOrder(asGuest(), [$a => 3, $b => 2]);
    makeUnpaidOnline($order['id'], now()->subMinute());
    expect(availableOf($a))->toBe(7);

    Event::fake([OrderCancelled::class]);
    $this->artisan('inventory:expire-reservations')->assertSuccessful();

    expect(availableOf($a))->toBe(10)->and(availableOf($b))->toBe(5)
        ->and(DB::table('stock_reservations')->pluck('status')->unique()->all())->toBe(['expired'])
        ->and(DB::table('stock_reservations')->whereNull('resolved_at')->count())->toBe(0)
        ->and(DB::table('stock_movements')->where('type', 'expire')->count())->toBe(2)
        ->and(DB::table('stock_movements')->where('type', 'release')->count())->toBe(0)
        ->and(DB::table('orders')->value('status'))->toBe('cancelled')
        ->and(DB::table('orders')->value('cancel_reason'))->toBe('Payment was not completed in time.')
        ->and(DB::table('payments')->value('status'))->toBe('cancelled')
        ->and(DB::table('order_status_history')->where('machine', 'order')->orderByDesc('id')->first())->toMatchArray(['to_status' => 'cancelled', 'actor_type' => 'system', 'actor_id' => null]);
    Event::assertDispatchedTimes(OrderCancelled::class, 1);
    assertStockConsistent();

    // A second run, or an overlapping one, finds nothing to do.
    $this->artisan('inventory:expire-reservations')->assertSuccessful();
    expect(DB::table('stock_movements')->where('type', 'expire')->count())->toBe(2)->and(availableOf($a))->toBe(10);
    assertStockConsistent();
});

it('leaves reservations that have not lapsed, COD holds and orders that were paid', function () {
    [$a] = stockedVariants([20]);
    $future = placedOrder(asGuest('a'), [$a => 1]);
    $cod = placedOrder(asGuest('b'), [$a => 1]);
    $paid = placedOrder(asGuest('c'), [$a => 1]);
    makeUnpaidOnline($future['id'], now()->addMinutes(10));
    makeUnpaidOnline($paid['id'], now()->subMinutes(10));
    DB::table('orders')->where('public_id', $paid['id'])->update(['status' => 'confirmed']);   // payment verified in the meantime

    $this->artisan('inventory:expire-reservations')->assertSuccessful();

    expect(DB::table('orders')->where('public_id', $future['id'])->value('status'))->toBe('pending_payment')
        ->and(DB::table('orders')->where('public_id', $cod['id'])->value('status'))->toBe('pending_confirmation')
        ->and(DB::table('orders')->where('public_id', $paid['id'])->value('status'))->toBe('confirmed')
        ->and(DB::table('stock_reservations')->where('status', 'active')->count())->toBe(3)
        ->and(availableOf($a))->toBe(17);
    assertStockConsistent();
});

it('expires a hold that has no order behind it and other reference types', function () {
    [$a] = stockedVariants([10]);
    $ledger = app(StockLedger::class);
    $ledger->reserve([$a => 2], 'order', 'NO-SUCH-ORDER', now()->subMinute());
    $ledger->reserve([$a => 1], 'cart', 'c-1', now()->subMinute());
    $ledger->reserve([$a => 1], 'cart', 'c-2', now()->addHour());

    $this->artisan('inventory:expire-reservations')->assertSuccessful();

    expect(DB::table('stock_reservations')->orderBy('id')->pluck('status')->all())->toBe(['expired', 'expired', 'active'])
        ->and(availableOf($a))->toBe(9);
    assertStockConsistent();
});

it('does not double-return stock when the customer cancels at the same moment', function () {
    [$a] = stockedVariants([10]);
    $order = placedOrder(asGuest(), [$a => 4]);
    makeUnpaidOnline($order['id'], now()->subMinute());

    // The customer's cancel wins; the sweep arrives afterwards (or the reverse: both orders leave the same result).
    cartCall('POST', '/orders/cancel', ['Idempotency-Key' => 'k-x'], ['order_number' => $order['order_number'], 'phone' => '01822334455', 'reason' => 'Changed my mind'])->assertOk();
    $this->artisan('inventory:expire-reservations')->assertSuccessful();

    expect(availableOf($a))->toBe(10)
        ->and(DB::table('stock_movements')->whereIn('type', ['release', 'expire'])->count())->toBe(1)
        ->and(DB::table('order_status_history')->where('machine', 'order')->where('to_status', 'cancelled')->count())->toBe(1);
    assertStockConsistent();
});

it('expires exactly once when the ledger is called twice for the same reference', function () {
    [$a] = stockedVariants([10]);
    $ledger = app(StockLedger::class);
    $ledger->reserve([$a => 3], 'order', 'ORDER-X', now()->subMinute());

    expect($ledger->expiredReferences(now()))->toBe([['type' => 'order', 'id' => 'ORDER-X']])
        ->and($ledger->expire('order', 'ORDER-X'))->toBe(1)
        ->and($ledger->expire('order', 'ORDER-X'))->toBe(0)
        ->and($ledger->release('order', 'ORDER-X'))->toBe(0)
        ->and($ledger->expiredReferences(now()))->toBe([])
        ->and(availableOf($a))->toBe(10);
    assertStockConsistent();
});

it('does not expire a hold that has not lapsed even when asked directly', function () {
    [$a] = stockedVariants([10]);
    $ledger = app(StockLedger::class);
    $ledger->reserve([$a => 3], 'order', 'ORDER-Y', now()->addMinutes(5));
    $ledger->reserve([$a => 2], 'order', 'ORDER-COD');

    expect($ledger->expire('order', 'ORDER-Y'))->toBe(0)->and($ledger->expire('order', 'ORDER-COD'))->toBe(0)->and(availableOf($a))->toBe(5);
    assertStockConsistent();
});

it('is scheduled every minute', function () {
    $event = collect(app(Schedule::class)->events())->first(fn ($e) => str_contains($e->command, 'inventory:expire-reservations'));

    expect($event)->not->toBeNull()->and($event->expression)->toBe('* * * * *')->and($event->withoutOverlapping)->toBeTrue();
});
