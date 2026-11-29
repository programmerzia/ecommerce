<?php

namespace App\Modules\Engagement\Http\Resources;

use App\Modules\Engagement\Support\TicketAttachments;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminMessageResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'author_type' => $this->author_type,
            'author_id' => $this->author_id,
            'author_name' => $this->getAttribute('author_name'),
            'is_internal' => $this->is_internal,
            'body' => $this->body,
            'attachments' => TicketAttachments::present($this->attachments),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
