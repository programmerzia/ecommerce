<?php

namespace App\Platform\Sms;

use Illuminate\Database\Eloquent\Model;

/**
 * The admin-edited SMS configuration: one row (id 1), created on the first save. Until it exists the env defaults in
 * config/platform.php apply. `api_token` holds Crypt::encryptString output and is never serialised.
 */
class SmsSetting extends Model
{
    protected $guarded = [];

    protected $hidden = ['api_token'];

    protected function casts(): array
    {
        return ['sending_enabled' => 'boolean', 'daily_limit' => 'integer'];
    }
}
