<?php

namespace App\Modules\Engagement\Actions;

use App\Modules\Engagement\Enums\TicketStatus;
use App\Modules\Engagement\Models\SupportMessage;
use App\Modules\Engagement\Models\SupportTicket;
use App\Modules\Notifications\Contracts\Notify;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Throwable;

/** A staff reply (the customer sees it and is told by SMS) or an internal note (nobody but staff sees it). */
class StaffReplyToTicket
{
    /** The Notifications template key (its placeholders: store, store_phone, name, ticket_number). */
    private const TEMPLATE = 'support_reply';

    public function __construct(private Notify $notify) {}

    public function handle(SupportTicket $ticket, Model $staff, string $body, bool $internal): SupportMessage
    {
        $message = DB::transaction(function () use ($ticket, $staff, $body, $internal) {
            $ticket = SupportTicket::query()->lockForUpdate()->findOrFail($ticket->id);

            if ($ticket->status === TicketStatus::Closed) {
                throw new ApiException('TICKET_CLOSED', __('This request is closed. Reopen it first.'), 422);
            }

            $message = SupportMessage::create([
                'ticket_id' => $ticket->id,
                'author_type' => SupportMessage::STAFF,
                'author_id' => $staff->getKey(),
                'body' => $body,
                'is_internal' => $internal,
            ]);

            if (! $internal) {
                $ticket->update(['status' => TicketStatus::PendingCustomer, 'last_message_at' => now()]);
            }
            Audit::record($internal ? 'support.note_added' : 'support.replied', $ticket, null, ['ticket_number' => $ticket->ticket_number]);

            return $message;
        }, 3);

        if (! $internal) {
            $this->tell($ticket);
        }

        return $message;
    }

    /** The SMS is a courtesy: whatever goes wrong with it, the reply is already saved. */
    private function tell(SupportTicket $ticket): void
    {
        try {
            $this->notify->send(self::TEMPLATE, $ticket->phone,
                ['name' => $ticket->name, 'ticket_number' => $ticket->ticket_number], $ticket->customer_id);
        } catch (Throwable $e) {
            report($e);
        }
    }
}
