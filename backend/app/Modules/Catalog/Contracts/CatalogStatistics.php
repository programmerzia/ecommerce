<?php

namespace App\Modules\Catalog\Contracts;

/** PUBLIC CONTRACT of the Catalog module for reports (Reporting, RPT-01). */
interface CatalogStatistics
{
    /**
     * Products that are not deleted: `total` in any status, `active` the ones on sale.
     *
     * @return array{total: int, active: int}
     */
    public function productCounts(): array;
}
