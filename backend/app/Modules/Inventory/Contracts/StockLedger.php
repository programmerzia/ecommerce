<?php

namespace App\Modules\Inventory\Contracts;

use App\Platform\Http\ApiException;
use Carbon\CarbonInterface;
use Illuminate\Database\Query\Builder;

/**
 * PUBLIC CONTRACT of the Inventory module (ADR-013). The only way any module changes or reads stock.
 *
 * Stock lives in two counters per variant at the selling location (`MAIN` today): `on_hand` and
 * `reserved`; available to sell = on_hand - reserved. Every write is a conditional single-statement
 * UPDATE whose affected-row count decides the outcome (never read-then-write), plus one append-only
 * `stock_movements` row per counter change, in one transaction.
 *
 * Transactions: every write method opens its own transaction, so it is atomic on its own and also
 * safe inside a caller's transaction (place-order wraps reserve with the order insert): there it
 * becomes a savepoint, and a failure rolls back only the ledger's part before the exception reaches
 * the caller. Deadlocks are retried (3 attempts) only when the ledger owns the outermost
 * transaction; inside a caller's transaction the caller must retry the whole unit
 * (`DB::transaction($fn, 3)`), because MySQL has already rolled the whole transaction back.
 *
 * A variant without a counter row has no stock (available 0). Rows are normally created when Catalog
 * creates the variant (VariantCreated), lazily by restock/adjust, and by `inventory:backfill-counters`.
 */
interface StockLedger
{
    /**
     * Holds stock for a reference (e.g. 'order', '<order public id>'), all lines or none. Lines are
     * reserved in ascending variant id order, so two multi-line reservations cannot deadlock each other.
     * Per line: `UPDATE inventories SET reserved = reserved + q WHERE ... AND on_hand - reserved >= q`;
     * zero affected rows means that line is short. Every line is tried so that every short one is
     * reported, then all are rolled back.
     *
     * Idempotent: if the reference already holds active reservations for exactly these lines (same
     * variants, same quantities), nothing changes and the existing reservation ids are returned. Any
     * other active reservation for the same reference is a programming error (\LogicException); add to
     * an order by releasing and reserving again. Two concurrent calls for the same reference cannot both
     * succeed: the unique active-reservation key rejects the second.
     *
     * @param  array<int, int>  $lines  variant id => quantity (> 0)
     * @param  CarbonInterface|null  $expiresAt  null = held until released or committed (COD)
     * @return array<int, int> variant id => stock_reservations id
     *
     * @throws ApiException OUT_OF_STOCK (409), errors.lines: list of {variant_id, requested, available} for every short line
     */
    public function reserve(array $lines, string $referenceType, string $referenceId, ?CarbonInterface $expiresAt = null): array;

    /**
     * Gives back the reference's active reservations (cancellation, unpaid order): reserved -= q,
     * reservation status `released`, a `release` movement. Idempotent: a reservation already released,
     * expired or committed is skipped, so calling it twice (or concurrently) releases once.
     *
     * @return int number of reservations released by this call
     */
    public function release(string $referenceType, string $referenceId): int;

    /**
     * Like release(), for reservations whose time ran out (an unpaid online order, INV-04): the reservation
     * status becomes `expired` and the movement type `expire`, so reports can tell lapsed holds from cancellations.
     * Idempotent in the same way: only still-active reservations are touched, and only those whose `expires_at` has passed (a hold the payment flow has since cleared is left alone).
     *
     * @return int number of reservations expired by this call
     */
    public function expire(string $referenceType, string $referenceId): int;

    /**
     * References whose active reservations are past `expires_at` at `$now`, oldest first (INV-04 sweep).
     * COD reservations have no `expires_at` and never appear.
     *
     * @return list<array{type: string, id: string}>
     */
    public function expiredReferences(CarbonInterface $now, int $limit = 200): array;

    /**
     * Turns the reference's active reservations into a sale (parcel handed to the courier):
     * on_hand -= q and reserved -= q, status `committed`, a `sale` movement. Idempotent like release().
     *
     * @return int number of reservations committed by this call
     */
    public function commit(string $referenceType, string $referenceId): int;

    /**
     * Adds received or returned stock: on_hand += quantity, one movement of the reason's type. Not
     * idempotent by itself: the caller's own state transition (a shipment status change, a goods
     * receipt) guards against doing it twice.
     */
    public function restock(int $variantId, int $quantity, RestockReason $reason, ?string $referenceType = null, ?string $referenceId = null, ?int $staffId = null, ?string $note = null): StockLevel;

    /**
     * Records units that came back damaged (a customer return, RET-02): a `damage` movement that changes no
     * counter (on_hand_delta 0, reserved_delta 0; the units never re-enter sellable stock). The quantity is
     * written in the note as `damaged: <n>`. Not idempotent by itself: the caller's state transition guards it.
     */
    public function recordDamage(int $variantId, int $quantity, string $referenceType, string $referenceId, ?int $staffId = null, ?string $note = null): StockLevel;

    /**
     * Manual count correction: on_hand += delta (delta != 0). A decrease never goes below what is
     * reserved (`WHERE on_hand - reserved >= |delta|`). Requires a reason; writes an `adjustment`
     * movement and an `inventory.adjusted` audit row. Permission checks belong to the endpoint (INV-05).
     *
     * @throws ApiException OUT_OF_STOCK (409) when the decrease exceeds the available stock
     */
    public function adjust(int $variantId, int $delta, string $reason, ?int $staffId = null): StockLevel;

    /**
     * Available to sell (on_hand - reserved) per variant id, one query for any number of ids.
     * A variant without a counter row is 0.
     *
     * @param  list<int>  $variantIds
     * @return array<int, int> variant id => available
     */
    public function available(array $variantIds): array;

    /**
     * A query selecting `variant_id` of every variant with available > 0, for callers that must filter
     * in SQL (the product list's `in_stock` filter) without a query per row: `whereIn('v.id', $subquery)`.
     */
    public function inStockVariantIds(): Builder;

    /**
     * The ids among `$variantIds` that have stock on hand (and therefore possibly reserved). Their
     * counter rows are locked FOR UPDATE until the caller's transaction ends, so stock cannot arrive or
     * be reserved between this check and the caller's write (Catalog refuses to remove such a variant).
     * Call it inside a transaction.
     *
     * @param  list<int>  $variantIds
     * @return list<int>
     */
    public function variantsHoldingStock(array $variantIds): array;

    /**
     * Creates missing counter rows (0 on hand, 0 reserved) for the variants. Idempotent.
     *
     * @param  list<int>  $variantIds
     */
    public function ensureCounters(array $variantIds): void;
}
