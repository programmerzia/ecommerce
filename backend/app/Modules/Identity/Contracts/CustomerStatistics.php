<?php

namespace App\Modules\Identity\Contracts;

use DateTimeInterface;

/** PUBLIC CONTRACT of the Identity module for reports (Reporting, RPT-01). */
interface CustomerStatistics
{
    /** Registered customers (deleted ones excluded). */
    public function total(): int;

    /** Customers registered at or after `$since`. */
    public function registeredSince(DateTimeInterface $since): int;

    /** Customers registered at or after `$from` and before `$to` (RPT-02 comparisons). */
    public function registeredBetween(DateTimeInterface $from, DateTimeInterface $to): int;
}
