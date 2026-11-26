<?php

namespace App\Modules\Inventory\Database\Seeders;

use App\Modules\Inventory\Models\InventoryLocation;
use Illuminate\Database\Seeder;

/** Creates the `MAIN` location. Safe to re-run: an existing row is left untouched. */
class InventoryLocationSeeder extends Seeder
{
    public function run(): void
    {
        InventoryLocation::firstOrCreate(['code' => InventoryLocation::MAIN], ['name' => 'Main warehouse', 'is_active' => true]);
    }
}
