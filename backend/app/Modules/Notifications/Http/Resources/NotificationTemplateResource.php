<?php

namespace App\Modules\Notifications\Http\Resources;

use App\Modules\Notifications\Support\NotificationEvents;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationTemplateResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event' => $this->event,
            'channel' => $this->channel,
            'body_en' => $this->body_en,
            'body_bn' => $this->body_bn,
            'is_active' => $this->is_active,
            'placeholders' => NotificationEvents::allowed($this->event),
            'updated_at' => $this->updated_at,
        ];
    }
}
