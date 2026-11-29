<?php

namespace App\Modules\Engagement\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A ticket as its owner sees it; `messages` appears when loaded and never includes internal notes. */
class TicketResource extends JsonResource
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
            'order' => $this->getAttribute('order'),
            'last_message_at' => $this->last_message_at?->toIso8601String(),
            'closed_at' => $this->closed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'messages' => $this->whenLoaded('messages', fn () => MessageResource::collection($this->messages->where('is_internal', false)->values())),
        ];
    }
}
