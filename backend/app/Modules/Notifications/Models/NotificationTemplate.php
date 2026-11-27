<?php

namespace App\Modules\Notifications\Models;

use Illuminate\Database\Eloquent\Model;

class NotificationTemplate extends Model
{
    protected $fillable = ['event', 'channel', 'body_en', 'body_bn', 'is_active'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function body(string $locale): string
    {
        return $locale === 'en' ? $this->body_en : $this->body_bn;
    }
}
