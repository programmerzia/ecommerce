<?php

namespace App\Modules\Inventory\Support;

use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Inventory\Contracts\StockLevel;
use App\Modules\Inventory\Enums\ReservationStatus;
use App\Modules\Inventory\Enums\StockMovementType;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\InventoryLocation;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Carbon\CarbonInterface;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use LogicException;
use RuntimeException;

/**
 * StockLedger on MySQL. Every counter change is one conditional UPDATE whose affected-row count is
 * the decision; the database (unsigned columns, CHECK reserved <= on_hand) is the last line of defence.
 * See the contract for the semantics of each method.
 *
 * Lock order, the same everywhere, so that ledger calls cannot deadlock each other:
 * counters are touched in ascending variant id; release/commit claim a reservation row
 * (UPDATE ... WHERE status = 'active') before touching its counter, also in ascending variant id.
 */
final class DatabaseStockLedger implements StockLedger
{
    /** Deadlock / lock-wait retries, effective only when the ledger owns the outermost transaction. */
    private const ATTEMPTS = 3;

    public function reserve(array $lines, string $referenceType, string $referenceId, ?CarbonInterface $expiresAt = null): array
    {
        $lines = $this->lines($lines);
        $this->checkReference($referenceType, $referenceId);

        return DB::transaction(function () use ($lines, $referenceType, $referenceId, $expiresAt) {
            // Plain read, no lock: a locking read here would take gap locks that make concurrent
            // reservations of different orders deadlock on insert. The unique active key is the guard.
            $held = DB::table('stock_reservations')
                ->where('reference_type', $referenceType)->where('reference_id', $referenceId)
                ->where('status', ReservationStatus::Active->value)
                ->orderBy('variant_id')
                ->get(['id', 'variant_id', 'quantity']);

            if ($held->isNotEmpty()) {
                $heldLines = $held->mapWithKeys(fn ($r) => [(int) $r->variant_id => (int) $r->quantity])->all();
                if ($heldLines === $lines) {
                    return $held->mapWithKeys(fn ($r) => [(int) $r->variant_id => (int) $r->id])->all();
                }

                throw new LogicException("{$referenceType} {$referenceId} already holds a different active reservation; release it first.");
            }

            $locationId = $this->locationId(create: false);
            $now = now();
            $after = [];
            $short = [];

            foreach ($lines as $variantId => $quantity) {   // ascending variant id
                $affected = $locationId === null ? 0 : DB::update(
                    'UPDATE inventories SET reserved = reserved + ?, updated_at = ?
                     WHERE variant_id = ? AND location_id = ? AND on_hand - reserved >= ?',
                    [$quantity, $now, $variantId, $locationId, $quantity],
                );

                if ($affected === 1) {
                    $after[$variantId] = $this->counters($variantId, $locationId);
                } else {
                    $short[] = ['variant_id' => $variantId, 'requested' => $quantity, 'available' => $locationId === null ? 0 : $this->currentAvailable($variantId, $locationId)];
                }
            }

            if ($short !== []) {
                // Thrown inside the transaction: every line reserved above is rolled back.
                throw new ApiException('OUT_OF_STOCK', __('Some items are no longer available in the quantity requested.'), 409, ['lines' => $short]);
            }

            $ids = [];
            $movements = [];
            foreach ($lines as $variantId => $quantity) {
                $ids[$variantId] = DB::table('stock_reservations')->insertGetId([
                    'reference_type' => $referenceType,
                    'reference_id' => $referenceId,
                    'variant_id' => $variantId,
                    'location_id' => $locationId,
                    'quantity' => $quantity,
                    'status' => ReservationStatus::Active->value,
                    'expires_at' => $expiresAt,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                $movements[] = $this->movement(StockMovementType::Reserve, $after[$variantId], $locationId, 0, $quantity, [
                    'reservation_id' => $ids[$variantId], 'reference_type' => $referenceType, 'reference_id' => $referenceId,
                ]);
            }
            DB::table('stock_movements')->insert($movements);

            return $ids;
        }, self::ATTEMPTS);
    }

    public function release(string $referenceType, string $referenceId): int
    {
        return $this->settle($referenceType, $referenceId, ReservationStatus::Released);
    }

    public function expire(string $referenceType, string $referenceId): int
    {
        return $this->settle($referenceType, $referenceId, ReservationStatus::Expired);
    }

    public function expiredReferences(CarbonInterface $now, int $limit = 200): array
    {
        return DB::table('stock_reservations')
            ->where('status', ReservationStatus::Active->value)
            ->whereNotNull('expires_at')->where('expires_at', '<=', $now)
            ->groupBy('reference_type', 'reference_id')
            ->orderByRaw('MIN(expires_at)')
            ->limit($limit)
            ->get(['reference_type', 'reference_id'])
            ->map(fn ($r) => ['type' => $r->reference_type, 'id' => $r->reference_id])
            ->all();
    }

    public function commit(string $referenceType, string $referenceId): int
    {
        return $this->settle($referenceType, $referenceId, ReservationStatus::Committed);
    }

    public function restock(int $variantId, int $quantity, RestockReason $reason, ?string $referenceType = null, ?string $referenceId = null, ?int $staffId = null, ?string $note = null): StockLevel
    {
        $this->checkQuantity($quantity);

        return DB::transaction(function () use ($variantId, $quantity, $reason, $referenceType, $referenceId, $staffId, $note) {
            $locationId = $this->locationId(create: true);
            $level = $this->increaseOnHand($variantId, $locationId, $quantity);

            DB::table('stock_movements')->insert($this->movement(StockMovementType::from($reason->value), $level, $locationId, $quantity, 0, [
                'reference_type' => $referenceType, 'reference_id' => $referenceId, 'staff_id' => $staffId, 'note' => $note,
            ]));

            return $level;
        }, self::ATTEMPTS);
    }

    public function recordDamage(int $variantId, int $quantity, string $referenceType, string $referenceId, ?int $staffId = null, ?string $note = null): StockLevel
    {
        $this->checkQuantity($quantity);
        $this->checkReference($referenceType, $referenceId);

        return DB::transaction(function () use ($variantId, $quantity, $referenceType, $referenceId, $staffId, $note) {
            $locationId = $this->locationId(create: true);
            $this->ensureCounters([$variantId]);
            $level = $this->counters($variantId, $locationId);

            DB::table('stock_movements')->insert($this->movement(StockMovementType::Damage, $level, $locationId, 0, 0, [
                'reference_type' => $referenceType, 'reference_id' => $referenceId, 'staff_id' => $staffId,
                'note' => mb_substr('damaged: '.$quantity.($note === null || $note === '' ? '' : ' - '.$note), 0, 500),
            ]));

            return $level;
        }, self::ATTEMPTS);
    }

    public function adjust(int $variantId, int $delta, string $reason, ?int $staffId = null): StockLevel
    {
        $reason = trim($reason);
        if ($delta === 0 || $reason === '') {
            throw new InvalidArgumentException('An adjustment needs a non-zero delta and a reason.');
        }

        return DB::transaction(function () use ($variantId, $delta, $reason, $staffId) {
            $locationId = $this->locationId(create: true);

            if ($delta > 0) {
                $level = $this->increaseOnHand($variantId, $locationId, $delta);
            } else {
                $affected = DB::update(
                    'UPDATE inventories SET on_hand = on_hand - ?, updated_at = ?
                     WHERE variant_id = ? AND location_id = ? AND on_hand - reserved >= ?',
                    [-$delta, now(), $variantId, $locationId, -$delta],
                );
                if ($affected !== 1) {
                    throw new ApiException('OUT_OF_STOCK', __('Stock cannot be reduced below what is reserved.'), 409, [
                        'lines' => [['variant_id' => $variantId, 'requested' => -$delta, 'available' => $this->currentAvailable($variantId, $locationId)]],
                    ]);
                }
                $level = $this->counters($variantId, $locationId);
            }

            DB::table('stock_movements')->insert($this->movement(StockMovementType::Adjustment, $level, $locationId, $delta, 0, [
                'staff_id' => $staffId, 'note' => mb_substr($reason, 0, 500),
            ]));

            $inventory = Inventory::query()->where('variant_id', $variantId)->where('location_id', $locationId)
                ->first(['id', 'variant_id', 'location_id', 'on_hand', 'reserved']);
            Audit::record('inventory.adjusted', $inventory, ['on_hand' => $level->onHand - $delta], ['on_hand' => $level->onHand, 'delta' => $delta, 'reason' => $reason]);

            return $level;
        }, self::ATTEMPTS);
    }

    public function available(array $variantIds): array
    {
        $ids = $this->ids($variantIds);
        if ($ids === []) {
            return [];
        }

        $rows = DB::table('inventories as i')
            ->join('inventory_locations as l', 'l.id', '=', 'i.location_id')
            ->where('l.code', InventoryLocation::MAIN)
            ->whereIn('i.variant_id', $ids)
            ->get(['i.variant_id', DB::raw('i.on_hand - i.reserved as available')]);

        $out = array_fill_keys($ids, 0);
        foreach ($rows as $row) {
            $out[(int) $row->variant_id] = (int) $row->available;
        }

        return $out;
    }

    public function inStockVariantIds(): Builder
    {
        return DB::table('inventories as stk_i')
            ->join('inventory_locations as stk_l', 'stk_l.id', '=', 'stk_i.location_id')
            ->where('stk_l.code', InventoryLocation::MAIN)
            ->whereColumn('stk_i.on_hand', '>', 'stk_i.reserved')
            ->select('stk_i.variant_id');
    }

    public function variantsHoldingStock(array $variantIds): array
    {
        $ids = $this->ids($variantIds);
        if ($ids === []) {
            return [];
        }

        // Lock every counter row of these variants, stocked or not, so that no restock or reservation
        // can slip in before the caller's transaction (the variant removal) commits.
        return DB::table('inventories')->whereIn('variant_id', $ids)->orderBy('variant_id')->lockForUpdate()
            ->get(['variant_id', 'on_hand'])
            ->filter(fn ($r) => (int) $r->on_hand > 0)
            ->map(fn ($r) => (int) $r->variant_id)
            ->unique()->values()->all();
    }

    public function ensureCounters(array $variantIds): void
    {
        $ids = $this->ids($variantIds);
        if ($ids !== []) {
            $this->insertCounters($ids, $this->locationId(create: true));
        }
    }

    /** release() and commit(): claim each active reservation, then move its counter. */
    private function settle(string $referenceType, string $referenceId, ReservationStatus $to): int
    {
        $this->checkReference($referenceType, $referenceId);

        return DB::transaction(function () use ($referenceType, $referenceId, $to) {
            $reservations = DB::table('stock_reservations')
                ->where('reference_type', $referenceType)->where('reference_id', $referenceId)
                ->where('status', ReservationStatus::Active->value)
                ->when($to === ReservationStatus::Expired, fn ($q) => $q->whereNotNull('expires_at')->where('expires_at', '<=', now()))   // only holds that really lapsed
                ->orderBy('variant_id')->orderBy('id')
                ->get(['id', 'variant_id', 'location_id', 'quantity']);

            $now = now();
            $done = 0;
            $movements = [];

            foreach ($reservations as $r) {
                // The claim is the idempotency guard: a second (or concurrent) call finds it no longer active.
                $claimed = DB::update(
                    'UPDATE stock_reservations SET status = ?, resolved_at = ?, updated_at = ? WHERE id = ? AND status = ?'
                    .($to === ReservationStatus::Expired ? ' AND expires_at IS NOT NULL AND expires_at <= ?' : ''),
                    array_merge([$to->value, $now, $now, $r->id, ReservationStatus::Active->value], $to === ReservationStatus::Expired ? [$now] : []),
                );
                if ($claimed !== 1) {
                    continue;
                }

                $quantity = (int) $r->quantity;
                $affected = $to === ReservationStatus::Committed
                    ? DB::update(
                        'UPDATE inventories SET on_hand = on_hand - ?, reserved = reserved - ?, updated_at = ?
                         WHERE variant_id = ? AND location_id = ? AND reserved >= ? AND on_hand >= ?',
                        [$quantity, $quantity, $now, $r->variant_id, $r->location_id, $quantity, $quantity],
                    )
                    : DB::update(
                        'UPDATE inventories SET reserved = reserved - ?, updated_at = ?
                         WHERE variant_id = ? AND location_id = ? AND reserved >= ?',
                        [$quantity, $now, $r->variant_id, $r->location_id, $quantity],
                    );

                if ($affected !== 1) {
                    // Cannot happen while every write goes through this class: refuse rather than drift.
                    throw new RuntimeException("Stock counter of variant {$r->variant_id} is below its active reservation {$r->id}.");
                }

                $level = $this->counters((int) $r->variant_id, (int) $r->location_id);
                $movements[] = $to === ReservationStatus::Committed
                    ? $this->movement(StockMovementType::Sale, $level, (int) $r->location_id, -$quantity, -$quantity, ['reservation_id' => $r->id, 'reference_type' => $referenceType, 'reference_id' => $referenceId])
                    : $this->movement($to === ReservationStatus::Expired ? StockMovementType::Expire : StockMovementType::Release, $level, (int) $r->location_id, 0, -$quantity, ['reservation_id' => $r->id, 'reference_type' => $referenceType, 'reference_id' => $referenceId]);
                $done++;
            }

            if ($movements !== []) {
                DB::table('stock_movements')->insert($movements);
            }

            return $done;
        }, self::ATTEMPTS);
    }

    /** on_hand += quantity; creates the counter row on first use. */
    private function increaseOnHand(int $variantId, int $locationId, int $quantity): StockLevel
    {
        $increase = fn () => DB::update(
            'UPDATE inventories SET on_hand = on_hand + ?, updated_at = ? WHERE variant_id = ? AND location_id = ?',
            [$quantity, now(), $variantId, $locationId],
        );

        if ($increase() !== 1) {
            $this->insertCounters([$variantId], $locationId);
            if ($increase() !== 1) {
                throw new InvalidArgumentException("Unknown variant {$variantId}.");
            }
        }

        return $this->counters($variantId, $locationId);
    }

    /** INSERT IGNORE: an existing row stays as it is; an unknown variant (foreign key) is skipped. */
    private function insertCounters(array $variantIds, int $locationId): void
    {
        $now = now();
        DB::table('inventories')->insertOrIgnore(array_map(fn (int $id) => [
            'variant_id' => $id, 'location_id' => $locationId, 'on_hand' => 0, 'reserved' => 0, 'created_at' => $now, 'updated_at' => $now,
        ], $variantIds));
    }

    /** The counters right after this transaction changed them (the row is already locked by that UPDATE). */
    private function counters(int $variantId, int $locationId): StockLevel
    {
        $row = DB::table('inventories')->where('variant_id', $variantId)->where('location_id', $locationId)
            ->lockForUpdate()->first(['on_hand', 'reserved']);

        return new StockLevel($variantId, (int) $row->on_hand, (int) $row->reserved);
    }

    /** Latest committed value (locking read), for the `available` of an OUT_OF_STOCK line. */
    private function currentAvailable(int $variantId, int $locationId): int
    {
        $row = DB::table('inventories')->where('variant_id', $variantId)->where('location_id', $locationId)
            ->lockForUpdate()->first(['on_hand', 'reserved']);

        return $row === null ? 0 : (int) $row->on_hand - (int) $row->reserved;
    }

    /** The selling location. restock/adjust/ensureCounters create it if it was never seeded. */
    private function locationId(bool $create): ?int
    {
        $find = fn () => DB::table('inventory_locations')->where('code', InventoryLocation::MAIN)->value('id');
        $id = $find();

        if ($id === null && $create) {
            DB::table('inventory_locations')->insertOrIgnore([
                'code' => InventoryLocation::MAIN, 'name' => 'Main warehouse', 'is_active' => true, 'created_at' => now(), 'updated_at' => now(),
            ]);
            $id = $find();
        }

        return $id === null ? null : (int) $id;
    }

    /** @return array<string, mixed> one stock_movements row */
    private function movement(StockMovementType $type, StockLevel $level, int $locationId, int $onHandDelta, int $reservedDelta, array $extra = []): array
    {
        return [
            'variant_id' => $level->variantId,
            'location_id' => $locationId,
            'type' => $type->value,
            'on_hand_delta' => $onHandDelta,
            'reserved_delta' => $reservedDelta,
            'on_hand_after' => $level->onHand,
            'reserved_after' => $level->reserved,
            'reservation_id' => $extra['reservation_id'] ?? null,
            'reference_type' => $extra['reference_type'] ?? null,
            'reference_id' => $extra['reference_id'] ?? null,
            'staff_id' => $extra['staff_id'] ?? null,
            'note' => $extra['note'] ?? null,
            'created_at' => now(),
        ];
    }

    /**
     * @param  array<int, int>  $lines
     * @return array<int, int> sorted by variant id
     */
    private function lines(array $lines): array
    {
        if ($lines === []) {
            throw new InvalidArgumentException('Nothing to reserve.');
        }

        $out = [];
        foreach ($lines as $variantId => $quantity) {
            if (! is_int($variantId) || $variantId <= 0) {
                throw new InvalidArgumentException('Lines are keyed by variant id.');
            }
            $this->checkQuantity($quantity);
            $out[$variantId] = $quantity;
        }
        ksort($out);

        return $out;
    }

    private function checkQuantity(mixed $quantity): void
    {
        if (! is_int($quantity) || $quantity <= 0) {
            throw new InvalidArgumentException('A stock quantity is a positive integer.');
        }
    }

    private function checkReference(string $type, string $id): void
    {
        if ($type === '' || $id === '' || strlen($type) > 40 || strlen($id) > 64) {
            throw new InvalidArgumentException('A reservation reference needs a type (max 40) and an id (max 64).');
        }
    }

    /** @return list<int> */
    private function ids(array $variantIds): array
    {
        return array_values(array_unique(array_map('intval', $variantIds)));
    }
}
