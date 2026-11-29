<?php

namespace App\Modules\Orders\Contracts;

/**
 * PUBLIC CONTRACT of the Orders module for other modules' admin lists (Shipping's shipment list, Promotions'
 * coupon redemptions): find order ids by what staff type, and label orders by id. Read only.
 */
interface OrderDirectory
{
    /**
     * Ids of the orders whose number starts with `$term`, or whose customer phone (digits, at least 4) or name matches.
     *
     * @return list<int>
     */
    public function idsMatching(string $term, int $limit = 1000): array;

    /** @return list<int> */
    public function idsInZone(string $zoneCode): array;

    /**
     * @param  list<int>  $orderIds
     * @return array<int, OrderReference> keyed by order id
     */
    public function references(array $orderIds): array;
}
