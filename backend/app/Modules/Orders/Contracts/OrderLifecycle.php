<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Http\ApiException;

/**
 * PUBLIC CONTRACT of the Orders module: the only way an order's status changes (ADR-012).
 *
 * transition() checks the move against the transition map, then updates with
 * `UPDATE orders SET status = :to WHERE id = :id AND status = :from` (zero rows = someone else moved it
 * first), writes an `order_status_history` row with the actor and an `order.status_changed` audit row,
 * all in one transaction (a savepoint inside the caller's). `confirmed` and `cancelled` also stamp
 * `confirmed_at` / `cancelled_at` (+ `cancel_reason` = the note) and dispatch `OrderConfirmed` /
 * `OrderCancelled` after commit.
 *
 * It changes the status only: releasing stock or refunding on cancellation belongs to the caller
 * (ORD-05, INV-04), inside the same transaction.
 */
interface OrderLifecycle
{
    /**
     * @param  OrderStatus|null  $expectedFrom  when given, the move is refused unless the order is in that status now
     *
     * @throws ApiException NOT_FOUND (404) unknown order; INVALID_STATUS_TRANSITION (409) illegal move, or the order changed concurrently
     */
    public function transition(string $orderPublicId, OrderStatus $to, Actor $actor, ?string $note = null, ?OrderStatus $expectedFrom = null): OrderStatus;

    /** The order's current status, or null for an unknown public id. */
    public function statusOf(string $orderPublicId): ?OrderStatus;
}
