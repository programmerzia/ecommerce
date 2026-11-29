<?php

namespace App\Modules\Payments\Contracts;

use DateTimeInterface;

/** PUBLIC CONTRACT of the Payments module for reports (Reporting, RPT-02). Read only. */
interface PaymentReports
{
    /**
     * Completed refunds by the day (`group` day, week or month, in the `$offset` timezone) they completed, in the period
     * `$from` (inclusive) to `$to` (exclusive). Row: `bucket` (first day, `Y-m-d`), `refunds` (count), `amount` (decimal string).
     *
     * @param  'day'|'week'|'month'  $group
     * @return list<array{bucket: string, refunds: int, amount: string}>
     */
    public function refundsSeries(DateTimeInterface $from, DateTimeInterface $to, string $offset, string $group): array;
}
