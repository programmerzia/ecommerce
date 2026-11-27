<?php

namespace App\Modules\Shipping\Database\Seeders;

use App\Modules\Shipping\Couriers\ManualCourier;
use App\Modules\Shipping\Models\Courier;
use Illuminate\Database\Seeder;

/** The `manual` courier (SHP-11), the only one at launch. Safe to re-run: an existing row is left untouched. */
class CouriersSeeder extends Seeder
{
    public function run(): void
    {
        Courier::firstOrCreate(['code' => ManualCourier::CODE], ['name' => 'Manual booking', 'is_enabled' => true, 'cod_fee_bps' => 0]);
    }
}
