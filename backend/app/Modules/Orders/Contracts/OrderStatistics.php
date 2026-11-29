<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;
use DateTimeInterface;

/**
 * PUBLIC CONTRACT of the Orders module for reports (Reporting, RPT-01). Read only, aggregate queries, no order rows.
 * "Sales" are booked sales: the grand total of every order that is not cancelled, by the time it was placed.
 */
interface OrderStatistics
{
    /**
     * Number of orders per status value (`pending_payment`, `pending_confirmation`, `confirmed`, `processing`,
     * `completed`, `cancelled`); a status with no order is 0.
     *
     * @return array<string, int>
     */
    public function countsByStatus(): array;

    /**
     * Orders that are not cancelled and were placed at or after `$since` (all time when null).
     *
     * @return array{orders: int, amount: Money}
     */
    public function sales(?DateTimeInterface $since = null): array;

    /**
     * Same as `sales` for a closed period: placed at or after `$from` and before `$to` (RPT-02 comparisons).
     *
     * @return array{orders: int, amount: Money}
     */
    public function salesBetween(DateTimeInterface $from, DateTimeInterface $to): array;

    /** Orders a risk check flagged for manual review (ORD-07) that nobody has cleared yet. */
    public function needingReview(): int;
}
