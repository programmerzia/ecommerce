<?php

namespace App\Modules\Inventory\Models;

use Illuminate\Database\Eloquent\Model;

/** A warehouse. One today: `MAIN`, the selling location every StockLedger call works on. */
class InventoryLocation extends Model
{
    public const MAIN = 'MAIN';

    protected $fillable = ['code', 'name', 'address', 'is_active'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }
}
