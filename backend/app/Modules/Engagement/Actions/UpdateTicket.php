<?php

namespace App\Modules\Engagement\Actions;

use App\Modules\Engagement\Enums\TicketStatus;
use App\Modules\Engagement\Models\SupportTicket;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

/** Staff change a ticket's assignee, status or priority. Only the keys sent change. */
class UpdateTicket
{
    /** @param  array{assigned_to?: ?int, status?: string, priority?: string}  $data  validated by UpdateTicketRequest */
    public function handle(SupportTicket $ticket, array $data): SupportTicket
    {
        return DB::transaction(function () use ($ticket, $data) {
            $old = $ticket->only(['assigned_to', 'status', 'priority']);
            $changes = array_intersect_key($data, array_flip(['assigned_to', 'status', 'priority']));

            if (isset($changes['status'])) {
                $closing = $changes['status'] === TicketStatus::Closed->value;
                $changes['closed_at'] = $closing ? ($ticket->closed_at ?? now()) : null;
            }

            $ticket->update($changes);
            Audit::record('support.updated', $ticket, array_map(fn ($v) => $v instanceof \BackedEnum ? $v->value : $v, $old), array_intersect_key($data, $old));

            return $ticket->refresh();
        });
    }
}
