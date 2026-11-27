<?php

namespace App\Modules\Orders\Models;

use Illuminate\Database\Eloquent\Model;

/** A phone refused cash on delivery. Written only by the blocklist actions. */
class BlockedPhone extends Model
{
    protected $fillable = ['phone', 'reason', 'created_by'];
}
