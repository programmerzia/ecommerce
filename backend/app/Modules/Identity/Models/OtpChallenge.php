<?php

namespace App\Modules\Identity\Models;

use Illuminate\Database\Eloquent\Model;

class OtpChallenge extends Model
{
    public const UPDATED_AT = null;

    public const PURPOSE_LOGIN = 'login';

    protected $guarded = [];

    protected $hidden = ['code_hash'];

    protected $attributes = ['attempts' => 0];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'consumed_at' => 'datetime'];
    }
}
