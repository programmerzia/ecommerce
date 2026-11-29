<?php

namespace App\Modules\Orders\Contracts;

use LogicException;

/**
 * PUBLIC CONTRACT of the Orders module for Returns (RET-01, RET-02): reads an order with its frozen lines and
 * keeps `order_items.returned_quantity`, which Orders owns.
 */
interface OrderReturnSource
{
    /**
     * With `$lock` the order row is locked FOR UPDATE until the caller's transaction ends: two return requests for
     * the same order are serialised, so they cannot both claim the last returnable unit.
     */
    public function find(string $orderPublicId, bool $lock = false): ?ReturnableOrder;

    /** `$lock` as for find(). */
    public function findById(int $orderId, bool $lock = false): ?ReturnableOrder;

    /** The guest proof (order number and the phone it was placed with), as order tracking uses it. Null when either is wrong. */
    public function findByProof(string $orderNumber, string $phone, bool $lock = false): ?ReturnableOrder;

    /**
     * Adds received units to the line: `UPDATE order_items SET returned_quantity = returned_quantity + q WHERE id = ?
     * AND order_id = ? AND returned_quantity + q <= quantity`. Call inside the caller's transaction.
     *
     * @throws LogicException when the line is not in the order or would exceed its quantity
     */
    public function recordReturned(int $orderId, int $orderItemId, int $quantity): void;
}
