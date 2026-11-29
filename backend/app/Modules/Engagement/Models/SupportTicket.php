<?php

namespace App\Modules\Engagement\Models;

use App\Modules\Engagement\Enums\TicketCategory;
use App\Modules\Engagement\Enums\TicketPriority;
use App\Modules\Engagement\Enums\TicketStatus;
use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SupportTicket extends Model
{
    use HasPublicId;

    protected $fillable = ['ticket_number', 'customer_id', 'name', 'phone', 'order_id', 'subject', 'category', 'status', 'priority', 'assigned_to', 'last_message_at', 'closed_at'];

    protected function casts(): array
    {
        return [
            'category' => TicketCategory::class,
            'status' => TicketStatus::class,
            'priority' => TicketPriority::class,
            'last_message_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    public function messages(): HasMany
    {
        return $this->hasMany(SupportMessage::class, 'ticket_id')->orderBy('id');
    }
}
