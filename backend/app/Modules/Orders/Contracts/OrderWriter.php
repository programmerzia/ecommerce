<?php

namespace App\Modules\Orders\Contracts;

/**
 * PUBLIC CONTRACT: writes a new order with its frozen snapshots (Checkout's place-order calls it inside
 * its transaction, after stock is reserved under the order's public id).
 *
 * One call writes: the order, one vendor order per vendor (one today, ADR-016), the items, the address
 * snapshot, the first history row and an `order.placed` audit row. Each item's image is copied to an
 * order-owned path by a queued job after commit (Catalog deletes image files when an image is removed);
 * if the source is already gone the item's `image_path` becomes null. `OrderPlaced` is dispatched after
 * commit, never for a rolled-back order.
 *
 * The totals must already satisfy the invariant (subtotal = sum of line totals; grand total = subtotal -
 * discount + delivery + tax; each line total = unit price x quantity); a draft that does not is a
 * programming error (\LogicException), and MySQL CHECK constraints back it up.
 */
interface OrderWriter
{
    public function create(NewOrder $order): PlacedOrder;

    /**
     * The order already placed under an idempotency fingerprint (`NewOrder::$idempotencyKeyHash`), or null.
     * Lets place-order answer a retry with the first order after a failure that happened once it committed.
     */
    public function findByIdempotencyKey(string $fingerprint): ?PlacedOrder;
}
