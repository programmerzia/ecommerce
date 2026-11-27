<?php

namespace App\Modules\Orders\Models;

use Illuminate\Database\Eloquent\Model;

/** Append-only history of the four machines of an order. Insert only. */
class OrderStatusHistory extends Model
{
    public const UPDATED_AT = null;

    protected $table = 'order_status_history';

    protected $fillable = ['order_id', 'machine', 'from_status', 'to_status', 'actor_type', 'actor_id', 'note'];

    protected function casts(): array
    {
        return ['created_at' => 'datetime'];
    }
}
