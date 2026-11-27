<?php

namespace App\Modules\Orders\Contracts;

/**
 * PUBLIC CONTRACT: what Shipping needs to know about an order to ship it (its status, vendor orders, frozen
 * items, the customer's contact). Read-only; status changes still go through OrderLifecycle.
 */
interface OrderFulfilment
{
    /**
     * With `$lock` the order row is locked FOR UPDATE until the caller's transaction ends (the same lock
     * OrderCancellation takes), so a shipment cannot be booked on an order that is being cancelled.
     */
    public function find(string $orderPublicId, bool $lock = false): ?FulfilmentOrder;

    /** `$lock` as for find(). */
    public function findById(int $orderId, bool $lock = false): ?FulfilmentOrder;
}
