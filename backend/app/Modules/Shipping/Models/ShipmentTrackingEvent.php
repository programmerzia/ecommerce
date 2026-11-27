<?php

namespace App\Modules\Shipping\Models;

use App\Modules\Shipping\Contracts\ShipmentStatus;
use Illuminate\Database\Eloquent\Model;

/** Append-only tracking history of a shipment. Insert only. */
class ShipmentTrackingEvent extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['shipment_id', 'status', 'courier_status_raw', 'message', 'occurred_at'];

    protected function casts(): array
    {
        return ['status' => ShipmentStatus::class, 'occurred_at' => 'datetime', 'created_at' => 'datetime'];
    }
}
