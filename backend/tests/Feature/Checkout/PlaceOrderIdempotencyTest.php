<?php

require_once __DIR__.'/CheckoutHelpers.php';

use App\Modules\Orders\Events\OrderPlaced;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

/*
| The place-order idempotency key is also stored (hashed) on the order, because the HTTP middleware frees its key
| when a response is 5xx. A failure after the order committed must not let a retry place a second order.
*/

/** Fills the cart and returns [body, quote total]. */
function readyToPlace(array $headers, array $lines): array
{
    foreach ($lines as $variantId => $quantity) {
        addLine($headers, $variantId, $quantity);
    }
    $id = upazila();

    return [orderBody($id, quote($headers, $id)->assertOk()->json('data.grand_total.amount')), $id];
}

it('returns the first order when a retry follows a failure after the commit', function () {
    [$a, $b] = stockedVariants([10, 10]);
    [$body] = readyToPlace(asGuest(), [$a => 2, $b => 1]);

    // Something throws once the order has committed (a synchronous listener of the after-commit event).
    Event::listen(OrderPlaced::class, function () {
        throw new RuntimeException('listener failed after commit');
    });
    $failed = placeOrder(asGuest(), $body, 'retry-key-1');
    expect($failed->status())->toBe(500);

    // The order is there, once, with its reservations; the middleware freed the key (5xx).
    expect(DB::table('orders')->count())->toBe(1)
        ->and(DB::table('stock_reservations')->count())->toBe(2)
        ->and(DB::table('payments')->count())->toBe(1)
        ->and(DB::table('idempotency_keys')->count())->toBe(0);
    $orderPublicId = DB::table('orders')->value('public_id');

    Event::forget(OrderPlaced::class);
    $retry = placeOrder(asGuest(), $body, 'retry-key-1')->assertCreated();

    expect($retry->json('data.order.id'))->toBe($orderPublicId)
        ->and($retry->json('data.order.order_number'))->toBe(DB::table('orders')->value('order_number'))
        ->and($retry->json('data.order.grand_total.amount'))->toBe($body['expected_total']['amount'])
        ->and($retry->json('data.payment.method'))->toBe('cod')
        ->and($retry->json('data.payment.id'))->toBe(DB::table('payments')->value('public_id'))
        ->and(DB::table('orders')->count())->toBe(1)
        ->and(DB::table('order_items')->count())->toBe(2)
        ->and(DB::table('stock_reservations')->count())->toBe(2)
        ->and(DB::table('stock_movements')->where('type', 'reserve')->count())->toBe(2)
        ->and(DB::table('payments')->count())->toBe(1)
        ->and(DB::table('orders')->value('idempotency_key_hash'))->toHaveLength(64);
    assertStockConsistent();
});

it('does not place a second order even if the cart was refilled before the retry', function () {
    [$a] = stockedVariants([10]);
    [$body] = readyToPlace(asGuest(), [$a => 1]);

    Event::listen(OrderPlaced::class, fn () => throw new RuntimeException('after commit'));
    placeOrder(asGuest(), $body, 'retry-key-2');
    Event::forget(OrderPlaced::class);

    addLine(asGuest(), $a, 1);   // the shopper starts another cart meanwhile
    $retry = placeOrder(asGuest(), $body, 'retry-key-2')->assertCreated();

    expect(DB::table('orders')->count())->toBe(1)
        ->and($retry->json('data.order.id'))->toBe(DB::table('orders')->value('public_id'))
        ->and((int) DB::table('stock_reservations')->where('status', 'active')->sum('quantity'))->toBe(1);
});

it('scopes the stored key to its owner: the same key from another guest places its own order', function () {
    [$a] = stockedVariants([10]);
    [$bodyA] = readyToPlace(asGuest('a'), [$a => 1]);
    [$bodyB] = readyToPlace(asGuest('b'), [$a => 1]);

    $first = placeOrder(asGuest('a'), $bodyA, 'shared-key')->assertCreated();
    $second = placeOrder(asGuest('b'), $bodyB, 'shared-key')->assertCreated();

    expect($first->json('data.order.id'))->not->toBe($second->json('data.order.id'))
        ->and(DB::table('orders')->count())->toBe(2)
        ->and(DB::table('orders')->pluck('idempotency_key_hash')->unique()->count())->toBe(2);
});

it('still replays a normal success through the middleware and stores one hash per order', function () {
    [$a] = stockedVariants([10]);
    [$body] = readyToPlace(asGuest(), [$a => 1]);

    $first = placeOrder(asGuest(), $body, 'plain-key')->assertCreated();
    $replay = placeOrder(asGuest(), $body, 'plain-key')->assertCreated()->assertHeader('Idempotent-Replayed', 'true');

    expect($replay->json())->toBe($first->json())->and(DB::table('orders')->count())->toBe(1);
});
