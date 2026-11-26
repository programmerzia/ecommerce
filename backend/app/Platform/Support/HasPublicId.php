<?php

namespace App\Platform\Support;

use Illuminate\Support\Str;

/**
 * Gives a model a `public_id` (ULID) that is the ONLY identifier exposed in
 * URLs and JSON for customer-owned records (customers, orders, payments ...).
 * Auto-increment ids stay internal so nobody can enumerate /orders/1001.
 *
 * The table needs: $table->ulid('public_id')->unique();
 */
trait HasPublicId
{
    public static function bootHasPublicId(): void
    {
        static::creating(function ($model) {
            $model->public_id ??= (string) Str::ulid();
        });
    }

    public function getRouteKeyName(): string
    {
        return 'public_id';
    }
}
