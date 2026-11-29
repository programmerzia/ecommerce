<?php

namespace App\Modules\Notifications\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CustomerNotificationResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->public_id,
            'type' => $this->type,
            'title_en' => $this->title_en,
            'title_bn' => $this->title_bn,
            'body_en' => $this->body_en,
            'body_bn' => $this->body_bn,
            'order_public_id' => $this->order_public_id,
            'read_at' => $this->read_at,
            'created_at' => $this->created_at,
        ];
    }
}
