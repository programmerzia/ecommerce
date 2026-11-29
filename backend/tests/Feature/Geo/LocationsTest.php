<?php

use App\Modules\Geo\Database\Seeders\GeoSeeder;
use App\Modules\Geo\Models\DeliveryZone;
use App\Modules\Geo\Models\District;
use App\Modules\Geo\Models\Upazila;
use App\Platform\Audit\AuditLog;

beforeEach(fn () => $this->seed(GeoSeeder::class));

it('seeds the full national hierarchy and is safe to re-run', function () {
    $this->seed(GeoSeeder::class);

    expect(District::count())->toBe(64)
        ->and(Upazila::count())->toBeGreaterThan(500)
        ->and(DeliveryZone::count())->toBe(3);
});

it('serves the division -> district -> upazila cascade in both languages', function () {
    $divisions = $this->getJson('/api/v1/locations/divisions')->assertOk()->assertJsonCount(8, 'data')->json('data');
    $dhaka = collect($divisions)->firstWhere('name_en', 'Dhaka');
    expect($dhaka['name_bn'])->toBe('ঢাকা');

    $districts = $this->getJson('/api/v1/locations/districts?division_id='.$dhaka['id'])->assertOk()->json('data');
    $dhakaDistrict = collect($districts)->firstWhere('name_en', 'Dhaka');

    $upazilas = collect($this->getJson('/api/v1/locations/upazilas?district_id='.$dhakaDistrict['id'])->assertOk()->json('data'));
    expect($upazilas->firstWhere('name_en', 'Dhanmondi')['type'])->toBe('thana')
        ->and($upazilas->firstWhere('name_en', 'Savar')['type'])->toBe('upazila');

    $this->getJson('/api/v1/locations/districts')->assertStatus(422);
});

it('prices delivery by zone: inside Dhaka, suburbs and outside', function (string $upazila, string $zone, int $feePoisha) {
    $id = Upazila::where('name_en', $upazila)->value('id');

    $this->postJson('/api/v1/delivery/calculate', ['upazila_id' => $id])
        ->assertOk()
        ->assertJsonPath('data.zone.code', $zone)
        ->assertJsonPath('data.delivery_charge', ['amount' => $feePoisha, 'currency' => 'BDT'])
        ->assertJsonPath('data.cod_available', true);
})->with([
    ['Dhanmondi', 'inside_dhaka', 6000],
    ['Savar', 'dhaka_suburbs', 10000],
    ['Rupganj', 'dhaka_suburbs', 10000],   // Narayanganj district
    ['Debidwar', 'outside_dhaka', 12000],
]);

it('refuses delivery to an unknown or disabled area', function () {
    $this->postJson('/api/v1/delivery/calculate', ['upazila_id' => 999999])
        ->assertStatus(422)->assertJsonPath('code', 'LOCATION_NOT_SERVICEABLE');
});

it('lets a delivery manager change a zone fee and audits the change', function () {
    $staff = actingAsStaff('delivery-manager');
    $zone = DeliveryZone::where('code', 'outside_dhaka')->first();

    $this->patchJson("/api/v1/admin/delivery-zones/{$zone->id}", ['base_fee' => 15000])
        ->assertOk()
        ->assertJsonPath('data.base_fee.amount', 15000);

    $log = AuditLog::where('action', 'delivery_zone.updated')->sole();
    expect($log->old_values['base_fee'])->toBe('120.00')
        ->and($log->new_values['base_fee'])->toBe('150.00')
        ->and($log->actor_id)->toBe($staff->id);

    // Money must be integer poisha: a decimal string is a validation error, not a silent cast.
    $this->patchJson("/api/v1/admin/delivery-zones/{$zone->id}", ['base_fee' => '150.50'])->assertStatus(422);
});

it('stops roles without the permission from changing fees', function () {
    actingAsStaff('customer-support');
    $zone = DeliveryZone::first();

    $this->patchJson("/api/v1/admin/delivery-zones/{$zone->id}", ['base_fee' => 1])->assertStatus(403);
    $this->getJson('/api/v1/admin/delivery-zones')->assertStatus(403);
});

it('shows and accepts every delivery fee rule of a zone', function () {
    actingAsStaff('delivery-manager');
    $zone = DeliveryZone::where('code', 'outside_dhaka')->first();

    $listed = collect($this->getJson('/api/v1/admin/delivery-zones')->assertOk()->json('data'))->firstWhere('code', 'outside_dhaka');
    expect($listed)->toHaveKeys(['base_fee', 'eta_days', 'cod_available', 'is_active']);

    $this->patchJson("/api/v1/admin/delivery-zones/{$zone->id}", ['base_fee' => 13000, 'cod_available' => false, 'eta_min_days' => 3, 'eta_max_days' => 6])
        ->assertOk()->assertJsonPath('data.base_fee.amount', 13000)->assertJsonPath('data.cod_available', false)->assertJsonPath('data.eta_days', ['min' => 3, 'max' => 6]);
    expect($zone->refresh()->cod_available)->toBeFalse();

    // A PATCH with one end of the estimate is judged against the stored other end.
    $this->patchJson("/api/v1/admin/delivery-zones/{$zone->id}", ['eta_max_days' => 2])->assertStatus(422)->assertJsonValidationErrors('eta_max_days', 'errors');
    $this->patchJson("/api/v1/admin/delivery-zones/{$zone->id}", ['eta_min_days' => 9])->assertStatus(422)->assertJsonValidationErrors('eta_min_days', 'errors');
    $this->patchJson("/api/v1/admin/delivery-zones/{$zone->id}", ['eta_min_days' => 2])->assertOk();
    $this->patchJson("/api/v1/admin/delivery-zones/{$zone->id}", ['eta_max_days' => 8])->assertOk()->assertJsonPath('data.eta_days', ['min' => 2, 'max' => 8]);
});
