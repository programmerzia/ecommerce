<?php

namespace App\Modules\Promotions\Contracts;

use DateTimeInterface;

/** PUBLIC CONTRACT of the Promotions module for reports (Reporting, RPT-02). Read only. */
interface CouponReports
{
    /**
     * Redemptions made in the period (`$from` inclusive, `$to` exclusive) per coupon, most discount first. Row: `code`, `name_en`,
     * `name_bn`, `type`, `redemptions` (still in force), `released` (given back by a cancelled order), `discount` and `delivery_discount`
     * (decimal strings, redemptions in force only).
     *
     * @return list<array<string, mixed>>
     */
    public function redemptions(DateTimeInterface $from, DateTimeInterface $to): array;
}
