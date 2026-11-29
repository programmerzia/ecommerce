<?php

namespace App\Modules\Payments\Contracts;

/**
 * `refunds.status` (PAY-08). A manual refund (COD: the money is sent by bKash, Nagad, bank or cash outside the
 * system) is recorded `completed` at once. A gateway refund starts `pending` and becomes `completed` or `failed`
 * from the provider's answer.
 */
enum RefundStatus: string
{
    case Pending = 'pending';
    case Completed = 'completed';
    case Failed = 'failed';
}
