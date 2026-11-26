<?php

namespace App\Platform\Settings;

use Illuminate\Database\Eloquent\Model;

/** One row per key that differs from its default. Read and write through Settings, not directly. */
class Setting extends Model
{
    protected $guarded = [];
}
