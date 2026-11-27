<?php

namespace App\Modules\Shipping\Contracts;

use DateTimeInterface;

/** PUBLIC CONTRACT of the Shipping module for reports (Reporting, RPT-01). Read only aggregates. */
interface DeliveryStatistics
{
    /**
     * Delivery performance. Delivered and returned parcels are those that reached that status at or after `$since`.
     *
     * - `delivered_orders`: all time, orders that have a delivered shipment
     * - `delivered`, `returned`: shipments in the window
     * - `in_flight`: shipments right now that have left the warehouse and are not settled (picked up, in transit,
     *   out for delivery, delivery failed)
     * - `success_bp`: delivered / (delivered + returned) in basis points (10000 = 100%), null with nothing settled
     * - `average_hours`: mean whole hours from booking to delivery over the delivered ones, null with none
     *
     * @return array{delivered_orders: int, delivered: int, returned: int, in_flight: int, success_bp: int|null, average_hours: int|null}
     */
    public function performance(DateTimeInterface $since): array;
}
