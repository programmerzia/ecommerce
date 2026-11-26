<?php

namespace App\Modules\Inventory\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * The stock counters of one variant at one location. Read-only as a model: the counters are written
 * only by DatabaseStockLedger with conditional UPDATE statements, never through save().
 */
class Inventory extends Model
{
    protected $table = 'inventories';

    protected $guarded = ['*'];

    protected function casts(): array
    {
        return [
            'variant_id' => 'integer',
            'location_id' => 'integer',
            'on_hand' => 'integer',
            'reserved' => 'integer',
            'low_stock_threshold' => 'integer',
        ];
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(InventoryLocation::class, 'location_id');
    }
}
