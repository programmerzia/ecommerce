<?php

namespace App\Modules\Payments\Support;

use App\Modules\Payments\Contracts\PaymentStatus as S;

/** The payment transition map (ADR-012, APP_FLOW §7.2). The only place the allowed moves are listed. */
final class PaymentTransitions
{
    /** @return array<string, list<S>> */
    public static function map(): array
    {
        return [
            S::Pending->value => [S::Paid, S::Cancelled],                    // COD: collected, or order cancelled / parcel returned
            S::Initiated->value => [S::Processing, S::Failed, S::Cancelled],
            S::Processing->value => [S::Paid, S::Failed],
            S::Failed->value => [S::Initiated],                              // retry: a new attempt on the same payment
            S::Paid->value => [S::PartiallyRefunded, S::Refunded],
            S::PartiallyRefunded->value => [S::Refunded],
            S::Cancelled->value => [],
            S::Refunded->value => [],
        ];
    }

    public static function allows(S $from, S $to): bool
    {
        return in_array($to, self::map()[$from->value], true);
    }
}
