<?php

namespace App\Platform\Audit;

use Illuminate\Database\Eloquent\Model;

/** Append-only. Never update or delete rows from application code. */
class AuditLog extends Model
{
    public const UPDATED_AT = null;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['old_values' => 'array', 'new_values' => 'array'];
    }
}
