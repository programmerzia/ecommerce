<?php

require_once __DIR__.'/CheckoutHelpers.php';

use Illuminate\Process\Pool;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/*
| CHK-04 under real parallelism on MySQL: separate PHP processes (tests/Support/checkout-worker.php), each
| with its own connection, released at the same instant, each sending a real place-order request through
| the whole HTTP stack. Same approach as Inventory's StockConcurrencyTest: fixtures are committed first
| (other connections cannot see RefreshDatabase's open transaction) and every table is emptied afterwards.
*/

/**
 * @param  list<array{headers: array<string, string>, body: array<string, mixed>}>  $requests
 * @return list<array{status: int, body: array<string, mixed>}>
 */
function runCheckoutWorkers(array $requests): array
{
    $startAt = microtime(true) + 1.5;
    $env = [
        'APP_ENV' => 'testing',
        'DB_CONNECTION' => 'mysql',
        'DB_DATABASE' => config('database.connections.mysql.database'),
        'DB_URL' => '',
        'CACHE_STORE' => 'array',
        'QUEUE_CONNECTION' => 'sync',
        'SESSION_DRIVER' => 'array',
    ];

    $results = Process::pool(function (Pool $pool) use ($requests, $startAt, $env) {
        foreach ($requests as $i => $r) {
            $pool->as("w{$i}")->path(base_path())->env($env)->timeout(90)->command([PHP_BINARY, 'tests/Support/checkout-worker.php', json_encode([
                'start_at' => $startAt, 'uri' => '/api/v1/checkout/place-order', 'headers' => $r['headers'], 'body' => $r['body'],
            ])]);
        }
    })->start()->wait();

    $out = [];
    foreach ($requests as $i => $r) {
        $result = $results["w{$i}"];
        expect($result->successful())->toBeTrue("worker {$i} failed: ".$result->errorOutput().$result->output());
        $out[] = json_decode($result->output(), true, flags: JSON_THROW_ON_ERROR);
    }

    return $out;
}

/** Commits the fixtures, runs the body, and always leaves an empty database behind. */
function withCommittedCheckout(callable $body): void
{
    DB::commit();
    try {
        $body();
    } finally {
        Schema::disableForeignKeyConstraints();
        foreach (Schema::getTableListing(schemaQualified: false) as $table) {
            if ($table !== 'migrations' && DB::table($table)->exists()) {
                DB::table($table)->delete();
            }
        }
        Schema::enableForeignKeyConstraints();
    }
}

function cartRows(string $seed): int
{
    return DB::table('cart_items')->join('carts', 'carts.id', '=', 'cart_items.cart_id')
        ->where('carts.guest_token_hash', hash('sha256', guestToken($seed)))->count();
}

it('sells the last unit to exactly one of two parallel buyers', function () {
    [$v] = stockedVariants([1], 'last');
    $id = upazila();
    addLine(asGuest('a'), $v);
    addLine(asGuest('b'), $v);
    $total = quote(asGuest('a'), $id)->json('data.grand_total.amount');

    withCommittedCheckout(function () use ($id, $total, $v) {
        $results = runCheckoutWorkers(array_map(fn ($seed) => [
            'headers' => ['X-Guest-Token' => guestToken($seed), 'Idempotency-Key' => (string) Str::uuid()],
            'body' => orderBody($id, $total),
        ], ['a', 'b']));

        $statuses = array_column($results, 'status');
        sort($statuses);
        expect($statuses)->toBe([201, 409]);

        $winner = $results[0]['status'] === 201 ? 'a' : 'b';
        $loser = $winner === 'a' ? 'b' : 'a';
        $lost = $results[$winner === 'a' ? 1 : 0]['body'];
        expect($lost['code'])->toBe('OUT_OF_STOCK')
            ->and($lost['errors']['lines'])->toBe([['variant_id' => $v, 'requested' => 1, 'available' => 0]]);

        // Exactly one of everything, and the loser's cart is untouched.
        expect(DB::table('orders')->count())->toBe(1)
            ->and(DB::table('payments')->count())->toBe(1)
            ->and(DB::table('order_items')->count())->toBe(1)
            ->and(DB::table('stock_reservations')->where('status', 'active')->count())->toBe(1)
            ->and((int) DB::table('inventories')->where('variant_id', $v)->value('reserved'))->toBe(1)
            ->and(cartRows($winner))->toBe(0)
            ->and(cartRows($loser))->toBe(1);
        assertStockConsistent();
    });
});

it('never oversells: 10 parallel buyers for 3 units make exactly 3 orders', function () {
    [$v] = stockedVariants([3], 'crowd');
    $id = upazila();
    $seeds = array_map(fn ($c) => "crowd-{$c}", str_split('abcdefghij'));   // guestToken() pads seeds, so no numeric suffixes
    foreach ($seeds as $seed) {
        addLine(asGuest($seed), $v);
    }
    $total = quote(asGuest($seeds[0]), $id)->json('data.grand_total.amount');

    withCommittedCheckout(function () use ($seeds, $id, $total) {
        $results = runCheckoutWorkers(array_map(fn ($seed) => [
            'headers' => ['X-Guest-Token' => guestToken($seed), 'Idempotency-Key' => (string) Str::uuid()],
            'body' => orderBody($id, $total),
        ], $seeds));

        $codes = array_count_values(array_map(fn ($r) => $r['status'] === 201 ? 'created' : $r['body']['code'], $results));
        ksort($codes);
        expect($codes)->toBe(['OUT_OF_STOCK' => 7, 'created' => 3])
            ->and(DB::table('orders')->count())->toBe(3)
            ->and(DB::table('payments')->count())->toBe(3)
            ->and((int) DB::table('inventories')->sum('reserved'))->toBe(3);
        assertStockConsistent();
    });
});

it('places one order when the same request is sent twice at once with the same key', function () {
    [$v] = stockedVariants([5], 'twin');
    $id = upazila();
    addLine(asGuest('t'), $v, 2);
    $total = quote(asGuest('t'), $id)->json('data.grand_total.amount');

    withCommittedCheckout(function () use ($id, $total) {
        $request = ['headers' => ['X-Guest-Token' => guestToken('t'), 'Idempotency-Key' => 'same-key'], 'body' => orderBody($id, $total)];
        $results = runCheckoutWorkers([$request, $request]);

        $codes = array_map(fn ($r) => $r['status'] === 201 ? 'created' : $r['body']['code'], $results);
        sort($codes);
        // The second either waits out the first and replays it, or is told it is still in progress.
        expect($codes === ['created', 'created'] || $codes === ['IDEMPOTENCY_IN_PROGRESS', 'created'])->toBeTrue(json_encode($codes))
            ->and(DB::table('orders')->count())->toBe(1)
            ->and(DB::table('payments')->count())->toBe(1)
            ->and(DB::table('stock_reservations')->count())->toBe(1);
        assertStockConsistent();
    });
});

it('places one order when one cart is checked out twice at once with different keys (double tap)', function () {
    [$v] = stockedVariants([5], 'tap');
    $id = upazila();
    addLine(asGuest('d'), $v, 1);
    $total = quote(asGuest('d'), $id)->json('data.grand_total.amount');

    withCommittedCheckout(function () use ($id, $total) {
        $results = runCheckoutWorkers(array_map(fn ($k) => [
            'headers' => ['X-Guest-Token' => guestToken('d'), 'Idempotency-Key' => $k], 'body' => orderBody($id, $total),
        ], ['tap-1', 'tap-2']));

        $codes = array_map(fn ($r) => $r['status'] === 201 ? 'created' : $r['body']['code'], $results);
        sort($codes);
        // The cart row lock serialises them: the second sees the cart the first emptied.
        expect($codes)->toBe(['CART_EMPTY', 'created'])
            ->and(DB::table('orders')->count())->toBe(1)
            ->and((int) DB::table('inventories')->sum('reserved'))->toBe(1);
        assertStockConsistent();
    });
});
