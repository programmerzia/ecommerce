<?php

namespace App\Modules\Notifications\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationLog extends Model
{
    public const QUEUED = 'queued';

    public const SENT = 'sent';

    public const FAILED = 'failed';

    protected $fillable = [
        'channel', 'event', 'recipient', 'customer_id', 'locale', 'body', 'status', 'provider_message_id', 'cost', 'error',
        'dedupe_key', 'sent_at', 'driver',
    ];

    protected function casts(): array
    {
        return ['sent_at' => 'datetime'];
    }
}
