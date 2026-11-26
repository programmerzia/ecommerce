<?php

namespace App\Modules\Cart\Models;

use Illuminate\Database\Eloquent\Model;

class WishlistItem extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['customer_id', 'product_id'];

    protected function casts(): array
    {
        return ['created_at' => 'datetime'];
    }
}
