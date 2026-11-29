<?php

namespace App\Modules\Inventory\Contracts;

use DateTimeInterface;

/** PUBLIC CONTRACT of the Inventory module for reports (Reporting, RPT-03). Read only. */
interface StockReports
{
    /**
     * Stock per variant (summed over locations), ordered by variant id, for the variants after `$afterVariantId`.
     * Row: `variant_id`, `on_hand`, `reserved`, `low_stock_threshold` (null = none set).
     *
     * @return list<array{variant_id: int, on_hand: int, reserved: int, low_stock_threshold: int|null}>
     */
    public function levels(int $afterVariantId, int $limit): array;

    /**
     * Ledger totals by movement type for `$from` (inclusive) to `$to` (exclusive), types with no movement left out.
     * Row: `type`, `movements`, `units_in` (sum of positive on-hand changes), `units_out` (sum of negative, as a positive number),
     * `reserved_change` (net change of reserved).
     *
     * @return list<array{type: string, movements: int, units_in: int, units_out: int, reserved_change: int}>
     */
    public function movementTotals(DateTimeInterface $from, DateTimeInterface $to): array;
}
