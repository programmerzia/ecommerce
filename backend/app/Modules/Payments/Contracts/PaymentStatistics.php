<?php

namespace App\Modules\Payments\Contracts;

use App\Platform\Money\Money;

/** PUBLIC CONTRACT of the Payments module for reports (Reporting, RPT-01). Read only aggregates. */
interface PaymentStatistics
{
    /**
     * Per payment method (`cod`, `bkash`, `nagad`, `card`, only those with a payment): how many payments exist
     * and the amount of the ones that are paid (partially refunded included, before refunds).
     *
     * @return array<string, array{count: int, paid: Money}>
     */
    public function byMethod(): array;

    /**
     * Per payment status (only those with a payment): count and total amount.
     *
     * @return array<string, array{count: int, amount: Money}>
     */
    public function byStatus(): array;

    /**
     * Cash on delivery: `collected` is the amount of COD payments marked paid; `outstanding` the amount of COD payments
     * still waiting for the cash (pending), i.e. orders placed and not yet delivered, cancelled or returned.
     *
     * @return array{collected: Money, outstanding: Money}
     */
    public function codCollection(): array;
}
