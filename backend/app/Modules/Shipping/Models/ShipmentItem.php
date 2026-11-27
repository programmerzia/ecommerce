<?php

namespace App\Modules\Shipping\Models;

use Illuminate\Database\Eloquent\Model;

/** One order line (or part of it) in a parcel. `variant_id` is the order item's, kept so a return can restock it. */
class ShipmentItem extends Model
{
    protected $fillable = ['shipment_id', 'order_item_id', 'variant_id', 'quantity'];

    protected function casts(): array
    {
        return ['quantity' => 'integer'];
    }
}
