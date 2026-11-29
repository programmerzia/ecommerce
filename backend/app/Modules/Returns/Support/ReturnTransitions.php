<?php

namespace App\Modules\Returns\Support;

use App\Modules\Returns\Contracts\ReturnStatus as S;

/** The return transition map (ADR-012, APP_FLOW §7.4). The only place the allowed moves are listed. */
final class ReturnTransitions
{
    /** @return array<string, list<S>> from => allowed targets */
    public static function map(): array
    {
        return [
            S::Requested->value => [S::Approved, S::Rejected, S::Cancelled],
            S::Approved->value => [S::PickupArranged, S::Received, S::Cancelled],
            S::PickupArranged->value => [S::Received, S::Cancelled],
            S::Received->value => [S::Refunded, S::Closed],
            S::Rejected->value => [],
            S::Refunded->value => [],
            S::Closed->value => [],
            S::Cancelled->value => [],
        ];
    }

    public static function allows(S $from, S $to): bool
    {
        return in_array($to, self::map()[$from->value], true);
    }
}
