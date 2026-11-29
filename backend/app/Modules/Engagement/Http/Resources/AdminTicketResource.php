<?php

namespace App\Modules\Engagement\Http\Resources;

use Illuminate\Http\Request;

class AdminTicketResource extends TicketResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'ticket_number' => $this->ticket_number,
            'subject' => $this->subject,
            'category' => ['code' => $this->category->value] + $this->category->labels(),
            'status' => $this->status->value,
            'priority' => $this->priority->value,
            'customer' => ['id' => $this->customer_id, 'name' => $this->name, 'phone' => $this->phone, 'is_guest' => $this->customer_id === null],
            'order' => $this->getAttribute('order'),
            'assigned_to' => $this->assigned_to === null ? null : ['id' => $this->assigned_to, 'name' => $this->getAttribute('assignee_name')],
            'last_message_at' => $this->last_message_at?->toIso8601String(),
            'closed_at' => $this->closed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'messages' => $this->whenLoaded('messages', fn () => AdminMessageResource::collection($this->messages)),
        ];
    }
}
