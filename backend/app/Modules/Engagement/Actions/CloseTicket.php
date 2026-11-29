<?php

namespace App\Modules\Engagement\Actions;

use App\Modules\Engagement\Enums\TicketStatus;
use App\Modules\Engagement\Models\SupportTicket;

/** The customer closes their own request. Closing a closed ticket changes nothing. */
class CloseTicket
{
    public function handle(SupportTicket $ticket): SupportTicket
    {
        if ($ticket->status !== TicketStatus::Closed) {
            $ticket->update(['status' => TicketStatus::Closed, 'closed_at' => now()]);
        }

        return $ticket->refresh();
    }
}
