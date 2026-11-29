<?php

namespace App\Modules\Engagement\Enums;

enum TicketStatus: string
{
    case Open = 'open';
    case PendingCustomer = 'pending_customer';
    case Resolved = 'resolved';
    case Closed = 'closed';
}
