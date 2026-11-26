<?php

namespace App\Modules\Geo\Database\Seeders;

use App\Modules\Geo\Models\DeliveryZone;
use App\Modules\Geo\Models\District;
use App\Modules\Geo\Models\Division;
use App\Modules\Geo\Models\Upazila;
use App\Platform\Money\Money;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Cache;

/**
 * Loads 8 divisions, 64 districts and the upazila/thana list from
 * Database/data/*.json. Safe to re-run: rows are upserted by id, and zone
 * fees already edited by an admin are left alone.
 *
 * Data source: github.com/nuhil/bangladesh-geocode (MIT), plus Dhaka
 * metropolitan thanas added by hand. Courier-specific area ids are a
 * separate mapping owned by the Shipping module (task SHP-02).
 */
class GeoSeeder extends Seeder
{
    public function run(): void
    {
        $zones = $this->zones();
        $data = fn (string $file) => json_decode(file_get_contents(__DIR__.'/../data/'.$file.'.json'), true, flags: JSON_THROW_ON_ERROR);

        Division::upsert($data('divisions'), ['id'], ['name_en', 'name_bn']);

        $districts = $data('districts');
        $dhakaDistrictId = collect($districts)->firstWhere('name_en', 'Dhaka')['id'];

        // docs/CONTEXT.md §4: Dhaka's non-metropolitan upazilas, Gazipur and Narayanganj are "suburbs".
        $suburbs = ['Dhaka', 'Gazipur', 'Narayanganj'];

        District::upsert(array_map(fn (array $d) => $d + [
            'delivery_zone_id' => in_array($d['name_en'], $suburbs, true) ? $zones[DeliveryZone::DHAKA_SUBURBS] : $zones[DeliveryZone::OUTSIDE_DHAKA],
        ], $districts), ['id'], ['division_id', 'name_en', 'name_bn']);

        foreach (array_chunk($data('upazilas'), 200) as $chunk) {
            Upazila::upsert(array_map(fn (array $u) => $u + [
                // Dhaka metropolitan thanas override their district's "suburbs" zone.
                'delivery_zone_id' => $u['type'] === 'thana' && $u['district_id'] === $dhakaDistrictId ? $zones[DeliveryZone::INSIDE_DHAKA] : null,
            ], $chunk), ['id'], ['district_id', 'name_en', 'name_bn', 'type']);
        }

        // Drop only the location lists cached by LocationController.
        Cache::forget('geo:divisions');
        foreach ($data('divisions') as $division) {
            Cache::forget("geo:districts:{$division['id']}");
        }
        foreach ($districts as $district) {
            Cache::forget("geo:upazilas:{$district['id']}");
        }
    }

    /** @return array<string, int> zone code => id */
    private function zones(): array
    {
        $defaults = [
            [DeliveryZone::INSIDE_DHAKA, 'Inside Dhaka', 'ঢাকার ভিতরে', 6000, 1, 2],
            [DeliveryZone::DHAKA_SUBURBS, 'Dhaka Suburbs', 'ঢাকার উপশহর', 10000, 2, 3],
            [DeliveryZone::OUTSIDE_DHAKA, 'Outside Dhaka', 'ঢাকার বাইরে', 12000, 3, 5],
        ];

        $ids = [];
        foreach ($defaults as [$code, $en, $bn, $feePoisha, $min, $max]) {
            $ids[$code] = DeliveryZone::firstOrCreate(['code' => $code], [
                'name_en' => $en,
                'name_bn' => $bn,
                'base_fee' => Money::fromPoisha($feePoisha),
                'eta_min_days' => $min,
                'eta_max_days' => $max,
            ])->id;
        }

        return $ids;
    }
}
