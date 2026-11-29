<?php

namespace App\Modules\Shipping\Contracts;

use App\Modules\Orders\Contracts\Actor;

/**
 * PUBLIC CONTRACT of the Shipping module, used by Orders (order detail, cancellation guard, completion).
 * Orders addresses its orders by internal id here; nothing of this crosses the API.
 */
interface OrderShipments
{
    /**
     * Every shipment of the given orders, oldest first, keyed by order id (orders without one are absent).
     *
     * @param  list<int>  $orderIds
     * @return array<int, list<ShipmentView>>
     */
    public function forOrders(array $orderIds): array;

    /**
     * True when a shipment of the order has been handed to the courier (picked up or later, delivered and
     * returned included). With `$lock` the order's shipment rows are locked FOR UPDATE until the caller's
     * transaction ends, so no pickup can slip in between this check and the caller's write (cancellation).
     */
    public function isDispatched(int $orderId, bool $lock = false): bool;

    /**
     * Cancels every shipment of the order that has not been picked up (`pending`, `pickup_requested`), through
     * the shipment machine (history, tracking event, audit, courier cancel). Call inside the caller's transaction
     * after isDispatched(lock: true). Idempotent: already cancelled shipments are skipped.
     *
     * @return int how many shipments this call cancelled
     */
    public function cancelBeforePickup(int $orderId, Actor $actor, ?string $reason = null): int;

    /** True when the order has at least one live shipment and every live (not cancelled) one is delivered or returned to the merchant. */
    public function allSettled(int $orderId): bool;

    /**
     * Ids of the orders that have a shipment (any status), or only those booked with the courier `$courierCode`.
     * For the admin order list filters `has_shipment` and `courier`.
     *
     * @return list<int>
     */
    public function orderIdsWithShipments(?string $courierCode = null): array;
}
