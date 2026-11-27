<?php

use Illuminate\Process\Pool;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Schema;

/*
| Shared by the MySQL concurrency tests that go through place-order (Checkout, Promotions): real parallel PHP
| processes (tests/Support/checkout-worker.php), each with its own connection, released at the same instant.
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
