<?php

namespace App\Modules\Returns\Contracts;

/**
 * The return machine of ADR-012 (`returns.status`), plus `cancelled` (staff withdrew it before it was received).
 * Transitions: Support\ReturnTransitions; diagram: APP_FLOW §7.4.
 */
enum ReturnStatus: string
{
    case Requested = 'requested';
    case Approved = 'approved';
    case Rejected = 'rejected';
    case PickupArranged = 'pickup_arranged';
    case Received = 'received';
    case Refunded = 'refunded';
    case Closed = 'closed';
    case Cancelled = 'cancelled';

    /** Still waiting for the goods: its requested quantities hold the order's returnable units. */
    public function isOpen(): bool
    {
        return in_array($this, [self::Requested, self::Approved, self::PickupArranged], true);
    }

    /** Refused or withdrawn: it holds nothing. */
    public function isVoid(): bool
    {
        return in_array($this, [self::Rejected, self::Cancelled], true);
    }
}
