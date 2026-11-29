<?php

namespace App\Modules\Orders\Contracts;

/** PUBLIC CONTRACT of the Orders module for support tickets (Engagement, ENG-03): attach a ticket to an order the asker can prove. */
interface OrderLookup
{
    /**
     * The id of the order with this public id when it belongs to the customer (`$customerId`) or was placed with this
     * phone (`8801XXXXXXXXX`, for guests); null otherwise, so a stranger learns nothing about an order id.
     */
    public function idForAsker(string $orderPublicId, ?int $customerId, ?string $phone): ?int;
}
