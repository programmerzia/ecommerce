<?php

use App\Modules\Inventory\Contracts\StockLedger;
use Illuminate\Process\Pool;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Schema;

/*
| INV-03: the ledger under real parallelism. Each worker is a separate PHP process with its own MySQL
| connection (tests/Support/stock-worker.php), all released at the same instant.
|
| Other connections cannot see rows inside RefreshDatabase's open transaction, so each test commits
| its fixtures first and, in `finally`, truncates every table: the empty, migrated database the rest
| of the suite expects (the same approach as ProductSearchTest's FULLTEXT test).
*/

/**
 * Runs one worker per entry of `$jobs` in parallel and returns each worker's decoded results.
 *
 * @param  list<list<array<string, mixed>>>  $jobs  the ops of each worker
 * @return list<list<array<string, mixed>>>
 */
function runStockWorkers(array $jobs): array
{
    $startAt = microtime(true) + 1.0;   // a worker boots in ~0.1 s, so all are waiting at the same start line by then
    $env = [
        'APP_ENV' => 'testing',
        'DB_CONNECTION' => 'mysql',
        'DB_DATABASE' => config('database.connections.mysql.database'),
        'DB_URL' => '',
        'CACHE_STORE' => 'array',
        'QUEUE_CONNECTION' => 'sync',
        'SESSION_DRIVER' => 'array',
    ];

    $results = Process::pool(function (Pool $pool) use ($jobs, $startAt, $env) {
        foreach ($jobs as $i => $ops) {
            $pool->as("w{$i}")->path(base_path())->env($env)->timeout(90)
                ->command([PHP_BINARY, 'tests/Support/stock-worker.php', json_encode(['start_at' => $startAt, 'ops' => $ops])]);
        }
    })->start()->wait();

    $out = [];
    foreach ($jobs as $i => $ops) {
        $result = $results["w{$i}"];
        expect($result->successful())->toBeTrue("worker {$i} failed: ".$result->errorOutput().$result->output());
        $out[] = json_decode($result->output(), true, flags: JSON_THROW_ON_ERROR);
    }

    return $out;
}

/** Commits the fixtures, runs the body, and always leaves an empty database behind. */
function withCommittedStock(callable $body): void
{
    DB::commit();
    try {
        $body();
    } finally {
        // DELETE only the tables that have rows: TRUNCATE of every table costs seconds on MySQL 8.
        Schema::disableForeignKeyConstraints();
        foreach (Schema::getTableListing(schemaQualified: false) as $table) {
            if ($table !== 'migrations' && DB::table($table)->exists()) {
                DB::table($table)->delete();
            }
        }
        Schema::enableForeignKeyConstraints();
    }
}

it('sells 5 units to exactly 5 of 20 parallel buyers', function () {
    [$v] = stockedVariants([5], 'race');

    withCommittedStock(function () use ($v) {
        $results = array_merge(...runStockWorkers(array_map(
            fn ($i) => [['op' => 'reserve', 'ref' => "RACE-{$i}", 'lines' => [[$v, 1]]]],
            range(1, 20),
        )));

        $won = array_filter($results, fn ($r) => $r['ok']);
        $lost = array_filter($results, fn ($r) => ! $r['ok']);

        expect($won)->toHaveCount(5)->and($lost)->toHaveCount(15)
            ->and(array_unique(array_column($lost, 'code')))->toBe(['OUT_OF_STOCK'])
            ->and(collect($lost)->pluck('errors.lines.0')->unique(fn ($l) => json_encode($l))->values()->all())
            ->toBe([['variant_id' => $v, 'requested' => 1, 'available' => 0]]);

        $row = DB::table('inventories')->where('variant_id', $v)->first();
        expect((int) $row->on_hand)->toBe(5)->and((int) $row->reserved)->toBe(5)
            ->and(DB::table('stock_reservations')->where('status', 'active')->count())->toBe(5)
            ->and(DB::table('stock_movements')->where('type', 'reserve')->count())->toBe(5);
        assertStockConsistent();
    });
});

it('never oversells multi-unit, multi-line orders racing for the same stock', function () {
    [$a, $b] = stockedVariants([7, 4], 'multi');

    withCommittedStock(function () use ($a, $b) {
        // 20 buyers, each wants 2 of A and 1 of B: B (4 units) allows 4 orders, A (7 units) allows 3. So 3 win.
        $results = array_merge(...runStockWorkers(array_map(
            fn ($i) => [['op' => 'reserve', 'ref' => "MULTI-{$i}", 'lines' => $i % 2 ? [[$a, 2], [$b, 1]] : [[$b, 1], [$a, 2]]]],
            range(1, 20),
        )));

        expect(array_filter($results, fn ($r) => $r['ok']))->toHaveCount(3)
            ->and(array_unique(array_column(array_filter($results, fn ($r) => ! $r['ok']), 'code')))->toBe(['OUT_OF_STOCK']);

        $rows = DB::table('inventories')->whereIn('variant_id', [$a, $b])->orderBy('variant_id')->get();
        expect([(int) $rows[0]->reserved, (int) $rows[1]->reserved])->toBe([6, 3]);
        assertStockConsistent();
    });
});

it('does not deadlock when multi-line reservations overlap in opposite order, and stays consistent', function () {
    [$a, $b, $c] = stockedVariants([1000, 1000, 1000], 'lock');

    withCommittedStock(function () use ($a, $b, $c) {
        // 6 workers x 30 rounds. Half list the lines A, B, C and half C, B, A; every round reserves all
        // three, and every second round releases the previous one, so locks are taken and dropped constantly.
        $jobs = [];
        foreach (range(1, 6) as $w) {
            $ops = [];
            foreach (range(1, 30) as $round) {
                $lines = $w % 2 ? [[$a, 1], [$b, 2], [$c, 1]] : [[$c, 1], [$b, 2], [$a, 1]];
                $ops[] = ['op' => 'reserve', 'ref' => "LOCK-{$w}-{$round}", 'lines' => $lines];
                if ($round % 2 === 0) {
                    $ops[] = ['op' => 'release', 'ref' => 'LOCK-'.$w.'-'.($round - 1)];
                }
            }
            $jobs[] = $ops;
        }

        $results = array_merge(...runStockWorkers($jobs));
        $retries = array_sum(array_column($results, 'retries'));
        fwrite(STDERR, "\n  [INV-03] overlapping multi-line reservations: ".count($results)." operations, {$retries} deadlock retries\n");

        // Every operation succeeded, and none needed a deadlock retry: the ascending variant id order makes
        // opposite-order requests queue instead of deadlocking. (Without the sort this run deadlocks hundreds of times.)
        expect(array_filter($results, fn ($r) => ! $r['ok']))->toBe([])
            ->and($retries)->toBe(0);

        // 6 workers x 15 reservations still held: A 90, B 180, C 90.
        $reserved = DB::table('inventories')->whereIn('variant_id', [$a, $b, $c])->orderBy('variant_id')->pluck('reserved')->map(fn ($r) => (int) $r)->all();
        expect($reserved)->toBe([90, 180, 90])
            ->and(DB::table('stock_reservations')->where('status', 'active')->count())->toBe(6 * 15 * 3)
            ->and(DB::table('stock_reservations')->where('status', 'released')->count())->toBe(6 * 15 * 3);
        assertStockConsistent();
    });
});

it('releases or commits a reservation exactly once when the same call arrives in parallel', function () {
    [$v] = stockedVariants([10], 'once');
    app(StockLedger::class)->reserve([$v => 3], 'order', 'ONCE-R');
    app(StockLedger::class)->reserve([$v => 2], 'order', 'ONCE-C');

    withCommittedStock(function () use ($v) {
        // 10 workers release ONCE-R and 10 commit ONCE-C, all at the same instant.
        $jobs = array_merge(
            array_fill(0, 10, [['op' => 'release', 'ref' => 'ONCE-R']]),
            array_fill(0, 10, [['op' => 'commit', 'ref' => 'ONCE-C']]),
        );
        $results = runStockWorkers($jobs);

        $released = array_sum(array_map(fn ($r) => $r[0]['value'], array_slice($results, 0, 10)));
        $committed = array_sum(array_map(fn ($r) => $r[0]['value'], array_slice($results, 10)));
        expect($released)->toBe(1)->and($committed)->toBe(1);

        $row = DB::table('inventories')->where('variant_id', $v)->first();
        expect((int) $row->on_hand)->toBe(8)->and((int) $row->reserved)->toBe(0)
            ->and(DB::table('stock_movements')->where('type', 'release')->count())->toBe(1)
            ->and(DB::table('stock_movements')->where('type', 'sale')->count())->toBe(1);
        assertStockConsistent();
    });
});
