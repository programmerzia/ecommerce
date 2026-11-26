<?php

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Vendor;
use App\Platform\Audit\AuditLog;

/*
| Generated tests. They pass as generated; extend them as you add columns and rules.
| Every endpoint needs: the success path, the main failure, and the permission check.
*/

function makeBrand(array $attributes = []): Brand
{
    return Brand::create($attributes + ['slug' => 'sample', 'name_en' => 'Sample', 'name_bn' => 'নমুনা']);
}

it('lists only active brands to the public', function () {
    makeBrand();
    makeBrand(['slug' => 'hidden', 'is_active' => false]);

    $this->getJson('/api/v1/brands')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.slug', 'sample')
        ->assertJsonPath('meta.total', 1);
});

it('shows one brand by slug, and 404s for unknown or inactive ones', function () {
    makeBrand();
    makeBrand(['slug' => 'hidden', 'is_active' => false]);

    $this->getJson('/api/v1/brands/sample')->assertOk()->assertJsonPath('data.name_bn', 'নমুনা');
    $this->getJson('/api/v1/brands/hidden')->assertNotFound();
    $this->getJson('/api/v1/brands/nope')->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');
});

it('lets permitted staff create, update and delete, and audits each change', function () {
    actingAsStaff('super-admin');

    $id = $this->postJson('/api/v1/admin/brands', ['slug' => 'new-one', 'name_en' => 'New One', 'name_bn' => 'নতুন'])
        ->assertCreated()
        ->assertJsonPath('data.slug', 'new-one')
        ->json('data.id');

    $this->patchJson("/api/v1/admin/brands/{$id}", ['name_en' => 'Renamed'])
        ->assertOk()
        ->assertJsonPath('data.name_en', 'Renamed')
        ->assertJsonPath('data.slug', 'new-one');

    $this->deleteJson("/api/v1/admin/brands/{$id}")->assertOk();

    expect(Brand::count())->toBe(0)
        ->and(Brand::withTrashed()->count())->toBe(1)
        ->and(AuditLog::where('action', 'like', 'brand.%')->orderBy('id')->pluck('action')->all())
        ->toBe(['brand.created', 'brand.updated', 'brand.deleted']);
});

it('validates input', function () {
    actingAsStaff('super-admin');
    makeBrand();

    $this->postJson('/api/v1/admin/brands', ['slug' => 'sample', 'name_en' => ''])
        ->assertStatus(422)
        ->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonStructure(['errors' => ['slug', 'name_en', 'name_bn']]);
});

it('searches and filters the admin list', function () {
    actingAsStaff('super-admin');
    makeBrand();
    makeBrand(['slug' => 'other', 'name_en' => 'Other', 'is_active' => false]);

    $this->getJson('/api/v1/admin/brands?q=oth')->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/admin/brands?is_active=1')->assertOk()->assertJsonPath('data.0.slug', 'sample');
});

it('refuses staff without the permission, and anyone not signed in', function () {
    $this->getJson('/api/v1/admin/brands')->assertStatus(401);

    actingAsStaff(null);   // a staff member with no role at all

    $this->getJson('/api/v1/admin/brands')->assertStatus(403);
    $this->postJson('/api/v1/admin/brands', ['slug' => 'x', 'name_en' => 'X', 'name_bn' => 'এক্স'])->assertStatus(403);
});

it('returns logo_url for a brand logo path', function () {
    actingAsStaff('super-admin');

    $this->postJson('/api/v1/admin/brands', ['slug' => 'logo', 'name_en' => 'Logo', 'name_bn' => 'লোগো', 'logo_path' => 'brands/logo.png'])
        ->assertCreated()
        ->assertJsonPath('data.logo_url', fn ($url) => str_ends_with($url, 'brands/logo.png'));
});

it('seeds exactly one house vendor, however often the seeder runs', function () {
    $this->seed(HouseVendorSeeder::class);
    $this->seed(HouseVendorSeeder::class);

    expect(Vendor::where('is_house', true)->count())->toBe(1);
});
