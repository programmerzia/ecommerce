<?php

namespace App\Modules\Catalog\Database\Seeders;

use App\Modules\Catalog\Models\Vendor;
use Illuminate\Database\Seeder;

/** Creates the one house vendor (ADR-016). Safe to re-run: an existing house vendor is left untouched. */
class HouseVendorSeeder extends Seeder
{
    public function run(): void
    {
        Vendor::firstOrCreate(
            ['is_house' => true],
            ['slug' => 'house', 'business_name' => config('app.name'), 'status' => 'approved'],
        );
    }
}
