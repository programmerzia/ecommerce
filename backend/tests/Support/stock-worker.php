<?php

/*
| One separate PHP process of StockConcurrencyTest (INV-03). Boots the application against the test
| database (the environment comes from the test), waits until the shared start time so that every
| worker hits MySQL at once, runs its operations through the real StockLedger, each inside an outer
| transaction as place-order will, and prints one JSON result per operation.
|
|   php tests/Support/stock-worker.php '{"start_at": 1764240000.5, "ops": [{"op": "reserve", "ref": "W1", "lines": [[12, 1]]}]}'
|
| ops: reserve (lines: [[variant_id, qty], ...] in the order given), release, commit (ref).
| An outer transaction that dies of a deadlock or lock wait timeout is retried (up to 5 times) and
| counted in `retries`, so a test can see whether one happened.
*/

use App\Modules\Inventory\Contracts\StockLedger;
use App\Platform\Http\ApiException;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Database\DeadlockException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

$base = dirname(__DIR__, 2);
require $base.'/vendor/autoload.php';
$app = require $base.'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$job = json_decode($argv[1], true, flags: JSON_THROW_ON_ERROR);
$ledger = app(StockLedger::class);
DB::connection()->getPdo();   // connect before the start line

while (microtime(true) < $job['start_at']) {
    usleep(200);
}

$results = [];
foreach ($job['ops'] as $op) {
    $retries = 0;
    while (true) {
        try {
            $value = DB::transaction(fn () => match ($op['op']) {
                'reserve' => $ledger->reserve(
                    array_reduce($op['lines'], fn ($carry, $l) => $carry + [$l[0] => $l[1]], []),
                    'order', $op['ref'],
                ),
                'release' => $ledger->release('order', $op['ref']),
                'commit' => $ledger->commit('order', $op['ref']),
            });
            $results[] = ['ok' => true, 'value' => $value, 'retries' => $retries];
            break;
        } catch (ApiException $e) {
            $results[] = ['ok' => false, 'code' => $e->errorCode, 'errors' => $e->errors, 'retries' => $retries];
            break;
        } catch (Throwable $e) {
            // Deadlock (1213) or lock wait timeout (1205): MySQL rolled the whole outer transaction back,
            // so retry it, as place-order will. Laravel reports it as a QueryException at the outermost
            // level and as a DeadlockException when it surfaces from a nested transaction.
            $concurrency = $e instanceof DeadlockException
                || ($e instanceof QueryException && in_array($e->errorInfo[1] ?? null, [1213, 1205], true));
            if ($concurrency && $retries < 5) {
                $retries++;

                continue;
            }
            $results[] = ['ok' => false, 'code' => $concurrency ? 'DEADLOCK' : 'EXCEPTION', 'message' => $e::class.': '.$e->getMessage(), 'retries' => $retries];
            break;
        }
    }
}

echo json_encode($results);
