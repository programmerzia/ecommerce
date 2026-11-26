<?php

use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Platform\Audit\AuditLog;
use App\Platform\Http\ApiException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

/*
| INV-02: the StockLedger contract, one rule per test. Concurrency is in StockConcurrencyTest.
*/

function ledger(): StockLedger
{
    return app(StockLedger::class);
}

/** @return array{on_hand: int, reserved: int} */
function counters(int $variantId): array
{
    $row = DB::table('inventories')->where('variant_id', $variantId)->first(['on_hand', 'reserved']);

    return ['on_hand' => (int) $row->on_hand, 'reserved' => (int) $row->reserved];
}

function outOfStock(callable $fn): ApiException
{
    try {
        $fn();
    } catch (ApiException $e) {
        expect($e->errorCode)->toBe('OUT_OF_STOCK')->and($e->status)->toBe(409);

        return $e;
    }

    throw new RuntimeException('Expected OUT_OF_STOCK');
}

it('restocks on_hand and writes one movement with the counters after it', function () {
    [$v] = stockedVariants([0]);

    $level = ledger()->restock($v, 7, RestockReason::Purchase, 'purchase_order', 'PO-1', note: 'First delivery');

    expect($level->onHand)->toBe(7)->and($level->reserved)->toBe(0)->and($level->available())->toBe(7)
        ->and(counters($v))->toBe(['on_hand' => 7, 'reserved' => 0]);
    $m = DB::table('stock_movements')->sole();
    expect($m->type)->toBe('purchase')->and($m->on_hand_delta)->toBe(7)->and($m->reserved_delta)->toBe(0)
        ->and($m->on_hand_after)->toBe(7)->and($m->reserved_after)->toBe(0)
        ->and($m->reference_type)->toBe('purchase_order')->and($m->reference_id)->toBe('PO-1')->and($m->note)->toBe('First delivery');
    assertStockConsistent();
});

it('creates a missing counter row on restock and rejects unknown variants and bad quantities', function () {
    [$v] = stockedVariants([0]);
    DB::table('inventories')->delete();

    expect(ledger()->restock($v, 2, RestockReason::Return)->onHand)->toBe(2)
        ->and(DB::table('inventories')->count())->toBe(1);

    expect(fn () => ledger()->restock(999999, 1, RestockReason::Purchase))->toThrow(InvalidArgumentException::class)
        ->and(fn () => ledger()->restock($v, 0, RestockReason::Purchase))->toThrow(InvalidArgumentException::class)
        ->and(fn () => ledger()->restock($v, -3, RestockReason::Purchase))->toThrow(InvalidArgumentException::class);
    expect(DB::table('inventories')->count())->toBe(1)->and(counters($v)['on_hand'])->toBe(2);
});

it('reserves every line, writes reservations and reserve movements, and returns the reservation ids', function () {
    [$a, $b] = stockedVariants([5, 3]);
    $expires = now()->addMinutes(15)->startOfSecond();

    $ids = ledger()->reserve([$b => 3, $a => 2], 'order', 'ORD-1', $expires);

    expect(array_keys($ids))->toBe([$a, $b])
        ->and(counters($a))->toBe(['on_hand' => 5, 'reserved' => 2])
        ->and(counters($b))->toBe(['on_hand' => 3, 'reserved' => 3])
        ->and(ledger()->available([$a, $b]))->toBe([$a => 3, $b => 0]);

    $r = DB::table('stock_reservations')->find($ids[$a]);
    expect($r->status)->toBe('active')->and($r->quantity)->toBe(2)->and($r->reference_type)->toBe('order')->and($r->reference_id)->toBe('ORD-1')
        ->and($r->expires_at)->toBe($expires->toDateTimeString());
    expect(DB::table('stock_movements')->where('type', 'reserve')->orderBy('variant_id')->get(['variant_id', 'reserved_delta', 'reserved_after', 'reservation_id'])->map(fn ($m) => (array) $m)->all())
        ->toBe([
            ['variant_id' => $a, 'reserved_delta' => 2, 'reserved_after' => 2, 'reservation_id' => $ids[$a]],
            ['variant_id' => $b, 'reserved_delta' => 3, 'reserved_after' => 3, 'reservation_id' => $ids[$b]],
        ]);
    assertStockConsistent();
});

it('reserves all lines or none, reporting every short line with what is available', function () {
    [$a, $b, $c] = stockedVariants([5, 1, 0]);
    DB::table('inventories')->where('variant_id', $c)->delete();   // no counter row at all: available 0

    $e = outOfStock(fn () => ledger()->reserve([$a => 2, $b => 3, $c => 1], 'order', 'ORD-2'));

    expect($e->errors)->toBe(['lines' => [
        ['variant_id' => $b, 'requested' => 3, 'available' => 1],
        ['variant_id' => $c, 'requested' => 1, 'available' => 0],
    ]]);
    expect(counters($a))->toBe(['on_hand' => 5, 'reserved' => 0])   // the line that fit was rolled back
        ->and(DB::table('stock_reservations')->count())->toBe(0)
        ->and(DB::table('stock_movements')->where('type', 'reserve')->count())->toBe(0);
    assertStockConsistent();
});

it('renders OUT_OF_STOCK with errors.lines through the API envelope', function () {
    [$a] = stockedVariants([1]);
    Route::get('/api/v1/_test/reserve', fn () => ledger()->reserve([$a => 2], 'order', 'X'));

    $this->getJson('/api/v1/_test/reserve')->assertStatus(409)
        ->assertJsonPath('code', 'OUT_OF_STOCK')
        ->assertJsonPath('errors.lines.0', ['variant_id' => $a, 'requested' => 2, 'available' => 1]);
});

it('is idempotent for the same reference and lines, and refuses a different second reservation', function () {
    [$a, $b] = stockedVariants([5, 5]);

    $first = ledger()->reserve([$a => 1, $b => 2], 'order', 'ORD-3');
    $again = ledger()->reserve([$b => 2, $a => 1], 'order', 'ORD-3');

    expect($again)->toBe($first)
        ->and(counters($a)['reserved'])->toBe(1)->and(counters($b)['reserved'])->toBe(2)
        ->and(DB::table('stock_reservations')->count())->toBe(2)
        ->and(DB::table('stock_movements')->where('type', 'reserve')->count())->toBe(2);

    expect(fn () => ledger()->reserve([$a => 2, $b => 2], 'order', 'ORD-3'))->toThrow(LogicException::class);
    expect(counters($a)['reserved'])->toBe(1);
});

it('rejects empty lines, non-positive quantities and bad references', function () {
    [$a] = stockedVariants([5]);

    expect(fn () => ledger()->reserve([], 'order', 'O'))->toThrow(InvalidArgumentException::class)
        ->and(fn () => ledger()->reserve([$a => 0], 'order', 'O'))->toThrow(InvalidArgumentException::class)
        ->and(fn () => ledger()->reserve([$a => -1], 'order', 'O'))->toThrow(InvalidArgumentException::class)
        ->and(fn () => ledger()->reserve([$a => 1], '', 'O'))->toThrow(InvalidArgumentException::class)
        ->and(fn () => ledger()->reserve([$a => 1], 'order', str_repeat('x', 65)))->toThrow(InvalidArgumentException::class);
    expect(counters($a)['reserved'])->toBe(0);
});

it('works inside a caller transaction: a failure undoes only the ledger part, a caller rollback undoes everything', function () {
    [$a, $b] = stockedVariants([5, 1]);

    DB::transaction(function () use ($a, $b) {
        ledger()->reserve([$a => 1], 'order', 'OUTER-1');
        outOfStock(fn () => ledger()->reserve([$a => 1, $b => 2], 'order', 'OUTER-2'));
        // The caller may go on: OUTER-1 is intact, OUTER-2 left nothing behind.
        expect(counters($a)['reserved'])->toBe(1)->and(DB::table('stock_reservations')->count())->toBe(1);
    });
    expect(counters($a)['reserved'])->toBe(1);

    try {
        DB::transaction(function () use ($a) {
            ledger()->reserve([$a => 3], 'order', 'OUTER-3');
            throw new RuntimeException('order insert failed');
        });
    } catch (RuntimeException) {
    }
    expect(counters($a)['reserved'])->toBe(1)
        ->and(DB::table('stock_reservations')->where('reference_id', 'OUTER-3')->count())->toBe(0);
    assertStockConsistent();
});

it('releases a reference once: counters back, status released, one release movement', function () {
    [$a, $b] = stockedVariants([5, 5]);
    ledger()->reserve([$a => 2, $b => 1], 'order', 'ORD-4');
    ledger()->reserve([$a => 1], 'order', 'OTHER');

    expect(ledger()->release('order', 'ORD-4'))->toBe(2)
        ->and(ledger()->release('order', 'ORD-4'))->toBe(0)
        ->and(ledger()->release('order', 'NEVER-RESERVED'))->toBe(0);

    expect(counters($a))->toBe(['on_hand' => 5, 'reserved' => 1])->and(counters($b))->toBe(['on_hand' => 5, 'reserved' => 0])
        ->and(DB::table('stock_reservations')->where('reference_id', 'ORD-4')->pluck('status')->unique()->all())->toBe(['released'])
        ->and(DB::table('stock_reservations')->where('reference_id', 'ORD-4')->whereNull('resolved_at')->count())->toBe(0)
        ->and(DB::table('stock_movements')->where('type', 'release')->count())->toBe(2)
        ->and(DB::table('stock_movements')->where('type', 'release')->where('variant_id', $a)->value('reserved_delta'))->toBe(-2);

    // A released reference can reserve again (a payment arriving after expiry, APP_FLOW §9).
    ledger()->reserve([$a => 2], 'order', 'ORD-4');
    expect(counters($a)['reserved'])->toBe(3);
    assertStockConsistent();
});

it('commits a reference once: on_hand and reserved both drop, sale movement; release after commit does nothing', function () {
    [$a, $b] = stockedVariants([5, 2]);
    ledger()->reserve([$a => 2, $b => 2], 'order', 'ORD-5');

    expect(ledger()->commit('order', 'ORD-5'))->toBe(2)
        ->and(ledger()->commit('order', 'ORD-5'))->toBe(0)
        ->and(ledger()->release('order', 'ORD-5'))->toBe(0);

    expect(counters($a))->toBe(['on_hand' => 3, 'reserved' => 0])->and(counters($b))->toBe(['on_hand' => 0, 'reserved' => 0])
        ->and(DB::table('stock_reservations')->pluck('status')->unique()->all())->toBe(['committed']);
    $sale = DB::table('stock_movements')->where('type', 'sale')->where('variant_id', $a)->sole();
    expect($sale->on_hand_delta)->toBe(-2)->and($sale->reserved_delta)->toBe(-2)->and($sale->on_hand_after)->toBe(3);
    assertStockConsistent();
});

it('adjusts on_hand both ways with a reason, an adjustment movement and an audit row', function () {
    [$a] = stockedVariants([5]);
    $staff = auth('staff')->user();

    expect(ledger()->adjust($a, 3, 'Found in back room', $staff->id)->onHand)->toBe(8)
        ->and(ledger()->adjust($a, -6, 'Count correction', $staff->id)->onHand)->toBe(2);

    $moves = DB::table('stock_movements')->where('type', 'adjustment')->orderBy('id')->get();
    expect($moves->pluck('on_hand_delta')->all())->toBe([3, -6])
        ->and($moves->pluck('note')->all())->toBe(['Found in back room', 'Count correction'])
        ->and($moves->pluck('staff_id')->unique()->all())->toBe([$staff->id]);

    $audit = AuditLog::where('action', 'inventory.adjusted')->orderBy('id')->get();
    expect($audit)->toHaveCount(2)
        ->and($audit[1]->old_values)->toBe(['on_hand' => 8])
        ->and($audit[1]->new_values)->toEqualCanonicalizing(['on_hand' => 2, 'delta' => -6, 'reason' => 'Count correction'])
        ->and($audit[1]->actor_id)->toBe($staff->id);
    assertStockConsistent();
});

it('never adjusts below what is reserved, and needs a non-zero delta and a reason', function () {
    [$a] = stockedVariants([5]);
    ledger()->reserve([$a => 4], 'order', 'ORD-6');

    $e = outOfStock(fn () => ledger()->adjust($a, -2, 'Shrinkage'));
    expect($e->errors['lines'][0])->toBe(['variant_id' => $a, 'requested' => 2, 'available' => 1])
        ->and(counters($a))->toBe(['on_hand' => 5, 'reserved' => 4]);

    expect(ledger()->adjust($a, -1, 'Shrinkage')->available())->toBe(0);
    expect(fn () => ledger()->adjust($a, 0, 'Nothing'))->toThrow(InvalidArgumentException::class)
        ->and(fn () => ledger()->adjust($a, 1, '   '))->toThrow(InvalidArgumentException::class);
    assertStockConsistent();
});

it('reads availability for any number of variants in one query, 0 without a counter', function () {
    $ids = stockedVariants([3, 0, 7, 1, 2]);
    ledger()->reserve([$ids[2] => 7], 'order', 'ORD-7');

    DB::flushQueryLog();
    DB::enableQueryLog();
    $available = ledger()->available([...$ids, 999999]);
    $queries = count(DB::getQueryLog());
    DB::disableQueryLog();

    expect($queries)->toBe(1)
        ->and($available)->toBe([$ids[0] => 3, $ids[1] => 0, $ids[2] => 0, $ids[3] => 1, $ids[4] => 2, 999999 => 0])
        ->and(ledger()->available([]))->toBe([]);
});

it('lets the database refuse reserved above on_hand, whatever the code does', function () {
    [$a] = stockedVariants([2]);

    expect(fn () => DB::table('inventories')->where('variant_id', $a)->update(['reserved' => 3]))->toThrow(QueryException::class)
        ->and(fn () => DB::table('inventories')->where('variant_id', $a)->update(['on_hand' => DB::raw('on_hand - 5')]))->toThrow(QueryException::class);
});
