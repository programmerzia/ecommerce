<?php

namespace App\Modules\Engagement\Actions;

use App\Modules\Engagement\Enums\TicketStatus;
use App\Modules\Engagement\Models\SupportMessage;
use App\Modules\Engagement\Models\SupportTicket;
use App\Modules\Engagement\Support\TicketAttachments;
use App\Platform\Http\ApiException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class AddCustomerMessage
{
    /** @param  array{message: string, attachments?: list<string>}  $data */
    public function handle(Model $customer, SupportTicket $ticket, array $data): SupportMessage
    {
        return DB::transaction(function () use ($customer, $ticket, $data) {
            $ticket = SupportTicket::query()->lockForUpdate()->findOrFail($ticket->id);

            if ($ticket->status === TicketStatus::Closed) {
                throw new ApiException('TICKET_CLOSED', __('This request is closed. Please open a new one.'), 422);
            }

            $message = SupportMessage::create([
                'ticket_id' => $ticket->id,
                'author_type' => SupportMessage::CUSTOMER,
                'author_id' => $customer->getKey(),
                'body' => $data['message'],
                'attachments' => TicketAttachments::claim($customer, $data['attachments'] ?? []) ?: null,
            ]);

            // An answer from the customer puts the ball back with the staff.
            $ticket->update(['status' => TicketStatus::Open, 'last_message_at' => now()]);

            return $message;
        }, 3);
    }
}
