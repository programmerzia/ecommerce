<?php

namespace App\Modules\Engagement\Actions;

use App\Modules\Engagement\Enums\TicketStatus;
use App\Modules\Engagement\Models\SupportMessage;
use App\Modules\Engagement\Models\SupportTicket;
use App\Modules\Engagement\Support\TicketAttachments;
use App\Modules\Engagement\Support\TicketNumber;
use App\Modules\Orders\Contracts\OrderLookup;
use App\Platform\Support\BdPhone;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** A support request from a customer or a guest; it is also what the contact form posts (ENG-03). */
class CreateTicket
{
    public function __construct(private OrderLookup $orders) {}

    /** @param  array<string, mixed>  $data  validated by CreateTicketRequest */
    public function handle(?Model $customer, array $data): SupportTicket
    {
        $phone = $customer?->phone ?? BdPhone::normalize($data['phone']);
        $name = $data['name'] ?? $customer?->name ?? __('Customer');

        $orderId = null;
        if (! empty($data['order_public_id'])) {
            $orderId = $this->orders->idForAsker($data['order_public_id'], $customer?->getKey(), $phone)
                ?? throw ValidationException::withMessages(['order_public_id' => [__('We could not find that order for your account or phone number.')]]);
        }

        return DB::transaction(function () use ($customer, $data, $phone, $name, $orderId) {
            $ticket = SupportTicket::create([
                'ticket_number' => TicketNumber::next(),
                'customer_id' => $customer?->getKey(),
                'name' => $name,
                'phone' => $phone,
                'order_id' => $orderId,
                'subject' => $data['subject'],
                'category' => $data['category'],
                'status' => TicketStatus::Open,
                'last_message_at' => now(),
            ]);

            SupportMessage::create([
                'ticket_id' => $ticket->id,
                'author_type' => SupportMessage::CUSTOMER,
                'author_id' => $customer?->getKey(),
                'body' => $data['message'],
                'attachments' => $customer === null ? null : (TicketAttachments::claim($customer, $data['attachments'] ?? []) ?: null),
            ]);

            return $ticket->refresh();
        }, 3);
    }
}
