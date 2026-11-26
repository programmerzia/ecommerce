<?php

namespace App\Modules\Inventory\Models;

use App\Modules\Inventory\Enums\StockMovementType;
use Illuminate\Database\Eloquent\Model;

/** Append-only ledger row: inserted by DatabaseStockLedger, never updated or deleted. */
class StockMovement extends Model
{
    public const UPDATED_AT = null;

    protected $guarded = ['*'];

    protected function casts(): array
    {
        return [
            'variant_id' => 'integer',
            'location_id' => 'integer',
            'type' => StockMovementType::class,
            'on_hand_delta' => 'integer',
            'reserved_delta' => 'integer',
            'on_hand_after' => 'integer',
            'reserved_after' => 'integer',
            'reservation_id' => 'integer',
            'staff_id' => 'integer',
        ];
    }
}
