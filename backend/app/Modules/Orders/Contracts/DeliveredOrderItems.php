<?php

namespace App\Modules\Orders\Contracts;

/**
 * PUBLIC CONTRACT of the Orders module for product reviews (Engagement, ENG-01). An item counts as delivered when
 * its order is completed (every shipment settled, ORD-06). Reads only.
 */
interface DeliveredOrderItems
{
    /** The line, when it is in a completed order of this customer; null for any other line (not theirs, not delivered, unknown). */
    public function find(int $customerId, int $orderItemId): ?DeliveredItem;

    /**
     * Every delivered line of the customer, newest order first.
     *
     * @return list<DeliveredItem>
     */
    public function forCustomer(int $customerId): array;
}
