<?php

require_once __DIR__.'/../Checkout/CheckoutHelpers.php';

use App\Modules\Geo\Models\Upazila;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerAddress;

/** A valid body for an upazila (by English name), with its district and division looked up. */
function addressBody(string $upazila = 'Dhanmondi', array $over = []): array
{
    $id = upazila($upazila);
    $u = Upazila::with('district')->find($id);

    return $over + [
        'label' => 'home', 'recipient_name' => 'Rahim Uddin', 'phone' => '01712345678',
        'division_id' => $u->district->division_id, 'district_id' => $u->district_id, 'upazila_id' => $id,
        'address_line' => 'House 12, Road 7', 'landmark' => 'Near the mosque',
    ];
}

it('saves an address and returns names in both languages and the delivery zone', function () {
    actingAsCustomer();

    $this->postJson('/api/v1/addresses', addressBody())->assertCreated()
        ->assertJsonPath('data.label', 'home')->assertJsonPath('data.phone', '01712345678')->assertJsonPath('data.is_default', true)
        ->assertJsonPath('data.upazila.name_en', 'Dhanmondi')->assertJsonPath('data.district.name_en', 'Dhaka')
        ->assertJsonPath('data.delivery_zone.code', 'inside_dhaka')->assertJsonPath('data.serviceable', true)
        ->assertJsonStructure(['data' => ['id', 'upazila' => ['name_bn'], 'division' => ['name_bn'], 'delivery_zone' => ['name_bn']]]);
    expect(CustomerAddress::first()->phone)->toBe('8801712345678');
});

it('validates the body and the location', function () {
    actingAsCustomer();
    $this->postJson('/api/v1/addresses', [])->assertStatus(422)->assertJsonValidationErrors(['label', 'recipient_name', 'phone', 'upazila_id', 'address_line']);
    $this->postJson('/api/v1/addresses', addressBody('Dhanmondi', ['label' => 'castle']))->assertStatus(422)->assertJsonValidationErrors('label');
    $this->postJson('/api/v1/addresses', addressBody('Dhanmondi', ['phone' => '123']))->assertStatus(422)->assertJsonValidationErrors('phone');
    $this->postJson('/api/v1/addresses', addressBody('Dhanmondi', ['upazila_id' => 99999999]))->assertStatus(422)->assertJsonPath('code', 'LOCATION_NOT_SERVICEABLE');

    // A district that is not the upazila's own.
    $other = Upazila::query()->whereHas('district', fn ($q) => $q->where('id', '!=', Upazila::with('district')->find(upazila())->district_id))->first();
    $this->postJson('/api/v1/addresses', addressBody('Dhanmondi', ['district_id' => $other->district_id]))->assertStatus(422)->assertJsonValidationErrors('district_id');
    $this->postJson('/api/v1/addresses', addressBody('Dhanmondi', ['division_id' => $other->district->division_id + 100]))->assertStatus(422)->assertJsonValidationErrors('division_id');
});

it('keeps exactly one default', function () {
    actingAsCustomer();
    $first = $this->postJson('/api/v1/addresses', addressBody())->json('data.id');
    $second = $this->postJson('/api/v1/addresses', addressBody('Gulshan'))->assertCreated()->assertJsonPath('data.is_default', false)->json('data.id');
    $third = $this->postJson('/api/v1/addresses', addressBody('Mirpur', ['is_default' => true]))->assertJsonPath('data.is_default', true)->json('data.id');

    expect(CustomerAddress::where('is_default', true)->pluck('public_id')->all())->toBe([$third]);

    $this->postJson("/api/v1/addresses/{$first}/default")->assertOk()->assertJsonPath('data.is_default', true);
    $list = $this->getJson('/api/v1/addresses')->assertOk()->assertJsonCount(3, 'data');
    expect($list->json('data.0.id'))->toBe($first)->and(collect($list->json('data'))->where('is_default', true))->toHaveCount(1);

    $this->putJson("/api/v1/addresses/{$second}", addressBody('Gulshan', ['is_default' => true]))->assertOk()->assertJsonPath('data.is_default', true);
    expect(CustomerAddress::where('is_default', true)->pluck('public_id')->all())->toBe([$second]);
});

it('cannot unset the default by editing, and promotes another when the default is deleted', function () {
    actingAsCustomer();
    $a = $this->postJson('/api/v1/addresses', addressBody())->json('data.id');
    $b = $this->postJson('/api/v1/addresses', addressBody('Gulshan'))->json('data.id');

    $this->putJson("/api/v1/addresses/{$a}", addressBody('Dhanmondi', ['is_default' => false, 'label' => 'office', 'address_line' => 'New office road 5']))
        ->assertOk()->assertJsonPath('data.is_default', true)->assertJsonPath('data.label', 'office')->assertJsonPath('data.address_line', 'New office road 5');

    $this->deleteJson("/api/v1/addresses/{$a}")->assertOk();
    expect(CustomerAddress::where('public_id', $b)->first()->is_default)->toBeTrue();
    $this->deleteJson("/api/v1/addresses/{$b}")->assertOk();
    $this->getJson('/api/v1/addresses')->assertJsonCount(0, 'data');
});

it('allows at most ten addresses per customer', function () {
    $customer = actingAsCustomer();
    foreach (range(1, 10) as $i) {
        $this->postJson('/api/v1/addresses', addressBody())->assertCreated();
    }
    $this->postJson('/api/v1/addresses', addressBody())->assertStatus(422)->assertJsonPath('code', 'ADDRESS_LIMIT_REACHED');

    // Another customer is not affected.
    $this->actingAs(Customer::create(['phone' => '8801711000099', 'name' => 'B']), 'customer');
    $this->postJson('/api/v1/addresses', addressBody())->assertCreated();
    expect(CustomerAddress::where('customer_id', $customer->id)->count())->toBe(10);
});

it('never lets one customer touch another\'s address', function () {
    actingAsCustomer();
    $id = $this->postJson('/api/v1/addresses', addressBody())->json('data.id');

    $this->actingAs(Customer::create(['phone' => '8801711000098', 'name' => 'B']), 'customer');
    $this->getJson('/api/v1/addresses')->assertJsonCount(0, 'data');
    $this->putJson("/api/v1/addresses/{$id}", addressBody())->assertNotFound();
    $this->deleteJson("/api/v1/addresses/{$id}")->assertNotFound();
    $this->postJson("/api/v1/addresses/{$id}/default")->assertNotFound();
    expect(CustomerAddress::count())->toBe(1);
});

it('flags an address whose area is no longer served instead of failing the list', function () {
    actingAsCustomer();
    $this->postJson('/api/v1/addresses', addressBody())->assertCreated();
    Upazila::query()->where('id', upazila())->update(['is_active' => false]);

    $this->getJson('/api/v1/addresses')->assertOk()->assertJsonPath('data.0.serviceable', false)->assertJsonPath('data.0.delivery_zone', null);
});

it('requires sign-in', function () {
    $this->getJson('/api/v1/addresses')->assertUnauthorized();
    $this->postJson('/api/v1/addresses', [])->assertUnauthorized();
});
