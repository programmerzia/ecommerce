<?php

namespace App\Modules\Payments\Contracts;

/** The payment machine of ADR-012 (`payments.status`). Transitions: Support\PaymentTransitions; diagram: APP_FLOW §7.2. */
enum PaymentStatus: string
{
    case Pending = 'pending';
    case Initiated = 'initiated';
    case Processing = 'processing';
    case Paid = 'paid';
    case Failed = 'failed';
    case Cancelled = 'cancelled';
    case PartiallyRefunded = 'partially_refunded';
    case Refunded = 'refunded';
}
