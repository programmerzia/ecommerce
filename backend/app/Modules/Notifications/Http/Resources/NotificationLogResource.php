<?php

namespace App\Modules\Notifications\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationLogResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'channel' => $this->channel,
            'event' => $this->event,
            'recipient' => $this->recipient,
            'locale' => $this->locale,
            'body' => $this->body,
            'status' => $this->status,
            'driver' => $this->driver,
            'provider_message_id' => $this->provider_message_id,
            'cost' => $this->cost,
            'error' => $this->error,
            'sent_at' => $this->sent_at,
            'created_at' => $this->created_at,
        ];
    }
}
