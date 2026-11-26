<?php

namespace App\Modules\Inventory\Models;

use App\Modules\Inventory\Enums\ReservationStatus;
use Illuminate\Database\Eloquent\Model;

/** Stock held for a reference (an order). Written only by DatabaseStockLedger. */
class StockReservation extends Model
{
    protected $guarded = ['*'];

    protected function casts(): array
    {
        return [
            'variant_id' => 'integer',
            'location_id' => 'integer',
            'quantity' => 'integer',
            'status' => ReservationStatus::class,
            'expires_at' => 'datetime',
            'resolved_at' => 'datetime',
        ];
    }
}
