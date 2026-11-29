<?php

namespace App\Modules\Shipping\Contracts;

use DateTimeInterface;

/** PUBLIC CONTRACT of the Shipping module for reports (Reporting, RPT-03). Read only. */
interface DeliveryReports
{
    /**
     * Shipments booked in the period (`$from` inclusive, `$to` exclusive), ordered by id after `$afterId`. Row: `id`, `order_id`,
     * `courier_name`, `consignment_id`, `status` (ShipmentStatus value), `cod_amount` (decimal string, 0.00 when prepaid),
     * `delivery_fee`, `booked_at`, `delivered_at`, `returned_at` (UTC `Y-m-d H:i:s` or null), `settled` (the parcel's COD money is in a
     * settled COD settlement).
     *
     * @return list<array<string, mixed>>
     */
    public function shipmentRows(DateTimeInterface $from, DateTimeInterface $to, int $afterId, int $limit): array;
}
