<?php

namespace Database\Seeders;

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use App\Modules\Cms\Database\Seeders\CmsPagesSeeder;
use App\Modules\Geo\Database\Seeders\GeoSeeder;
use App\Modules\Identity\Database\Seeders\RolesAndPermissionsSeeder;
use App\Modules\Inventory\Database\Seeders\InventoryLocationSeeder;
use App\Modules\Notifications\Database\Seeders\NotificationTemplatesSeeder;
use App\Modules\Shipping\Database\Seeders\CouriersSeeder;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Reference data every environment needs, production included.
     * Every seeder listed here must be idempotent. Demo/sample data belongs
     * in a separate seeder that is never called from here.
     */
    public function run(): void
    {
        $this->call([
            GeoSeeder::class,
            RolesAndPermissionsSeeder::class,
            HouseVendorSeeder::class,
            InventoryLocationSeeder::class,
            CouriersSeeder::class,
            NotificationTemplatesSeeder::class,
            CmsPagesSeeder::class,
        ]);
    }
}
