<?php

namespace App\Modules\Inventory\Contracts;

use Illuminate\Database\Query\Builder;

/** PUBLIC CONTRACT of the Inventory module for reports (Reporting, RPT-01). */
interface StockAlerts
{
    /**
     * Counts of live variants by stock state, `available` = on hand minus reserved, summed over locations:
     * `low_stock` has available at or below its own low-stock threshold, or the store-wide `low_stock_default_threshold` when it has none; `out_of_stock` has available 0.
     * A variant that is out of stock and has a threshold counts in both.
     *
     * @return array{low_stock: int, out_of_stock: int}
     */
    public function counts(): array;

    /**
     * A query selecting `variant_id` of the variants in a stock state, for the admin product list's `stock` filter
     * (`whereIn('id', $subquery)`): `out` available <= 0; `low` available above 0 and at or below its own low-stock
     * threshold (or the store-wide default); `in` available above that threshold.
     *
     * @param  'in'|'low'|'out'  $state
     */
    public function variantIdsInState(string $state): Builder;
}
