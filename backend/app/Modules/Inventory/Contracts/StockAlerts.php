<?php

namespace App\Modules\Inventory\Contracts;

/** PUBLIC CONTRACT of the Inventory module for reports (Reporting, RPT-01). */
interface StockAlerts
{
    /**
     * Counts of live variants by stock state, `available` = on hand minus reserved, summed over locations:
     * `low_stock` has a low-stock threshold set and available at or below it; `out_of_stock` has available 0.
     * A variant that is out of stock and has a threshold counts in both.
     *
     * @return array{low_stock: int, out_of_stock: int}
     */
    public function counts(): array;
}
