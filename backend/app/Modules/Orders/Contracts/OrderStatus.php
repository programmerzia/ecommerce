<?php

namespace App\Modules\Orders\Contracts;

/** The order machine of ADR-012 (`orders.status`). Transitions: Support\OrderTransitions; diagram: APP_FLOW §7.1. */
enum OrderStatus: string
{
    case PendingPayment = 'pending_payment';
    case PendingConfirmation = 'pending_confirmation';
    case Confirmed = 'confirmed';
    case Processing = 'processing';
    case Completed = 'completed';
    case Cancelled = 'cancelled';
}
