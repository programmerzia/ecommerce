<?php

namespace App\Modules\Cart\Models;

use Illuminate\Database\Eloquent\Model;

/** One open cart: owned by a customer or by a guest token (stored only as its sha256 hash). No totals are stored. */
class Cart extends Model
{
    protected $fillable = ['customer_id', 'guest_token_hash', 'coupon_code', 'last_activity_at'];

    protected function casts(): array
    {
        return ['last_activity_at' => 'datetime'];
    }

    public const COLUMNS = ['id', 'customer_id', 'guest_token_hash', 'coupon_code', 'last_activity_at'];
}
