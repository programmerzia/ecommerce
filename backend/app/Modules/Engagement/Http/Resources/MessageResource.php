<?php

namespace App\Modules\Engagement\Http\Resources;

use App\Modules\Engagement\Support\TicketAttachments;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A message for the customer: who wrote it (you / support), never a staff member's name or id. */
class MessageResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'from' => $this->author_type === 'staff' ? 'support' : 'customer',
            'body' => $this->body,
            'attachments' => TicketAttachments::present($this->attachments),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
