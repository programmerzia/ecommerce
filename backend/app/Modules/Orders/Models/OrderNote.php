<?php

namespace App\Modules\Orders\Models;

use Illuminate\Database\Eloquent\Model;

/** An internal staff note on an order (ORD-06 writes them). */
class OrderNote extends Model
{
    protected $fillable = ['order_id', 'staff_id', 'body'];
}
