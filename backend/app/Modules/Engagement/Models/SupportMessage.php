<?php

namespace App\Modules\Engagement\Models;

use Illuminate\Database\Eloquent\Model;

class SupportMessage extends Model
{
    public const CUSTOMER = 'customer';

    public const STAFF = 'staff';

    protected $fillable = ['ticket_id', 'author_type', 'author_id', 'body', 'is_internal', 'attachments'];

    protected function casts(): array
    {
        return ['is_internal' => 'boolean', 'attachments' => 'array'];
    }
}
