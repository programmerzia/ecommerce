<?php

use App\Modules\Catalog\Models\Category;
use App\Platform\Audit\AuditLog;

/*
| Generated tests. They pass as generated; extend them as you add columns and rules.
| Every endpoint needs: the success path, the main failure, and the permission check.
*/

function makeCategory(array $attributes = []): Category
{
    return Category::create($attributes + ['slug' => 'sample', 'name_en' => 'Sample', 'name_bn' => 'নমুনা']);
}

it('returns only the active tree to the public', function () {
    makeCategory();
    makeCategory(['slug' => 'hidden', 'is_active' => false]);

    $this->getJson('/api/v1/categories')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.slug', 'sample')
        ->assertJsonPath('data.0.children', []);
});

it('shows one category by slug, and 404s for unknown or inactive ones', function () {
    makeCategory();
    makeCategory(['slug' => 'hidden', 'is_active' => false]);

    $this->getJson('/api/v1/categories/sample')->assertOk()->assertJsonPath('data.name_bn', 'নমুনা');
    $this->getJson('/api/v1/categories/hidden')->assertNotFound();
    $this->getJson('/api/v1/categories/nope')->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');
});

it('lets permitted staff create, update and delete, and audits each change', function () {
    actingAsStaff('super-admin');

    $id = $this->postJson('/api/v1/admin/categories', ['slug' => 'new-one', 'name_en' => 'New One', 'name_bn' => 'নতুন'])
        ->assertCreated()
        ->assertJsonPath('data.slug', 'new-one')
        ->json('data.id');

    $this->patchJson("/api/v1/admin/categories/{$id}", ['name_en' => 'Renamed'])
        ->assertOk()
        ->assertJsonPath('data.name_en', 'Renamed')
        ->assertJsonPath('data.slug', 'new-one');

    $this->deleteJson("/api/v1/admin/categories/{$id}")->assertOk();

    expect(Category::count())->toBe(0)
        ->and(Category::withTrashed()->count())->toBe(1)
        ->and(AuditLog::where('action', 'like', 'category.%')->orderBy('id')->pluck('action')->all())
        ->toBe(['category.created', 'category.updated', 'category.deleted']);
});

it('validates input', function () {
    actingAsStaff('super-admin');
    makeCategory();

    $this->postJson('/api/v1/admin/categories', ['slug' => 'sample', 'name_en' => ''])
        ->assertStatus(422)
        ->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonStructure(['errors' => ['slug', 'name_en', 'name_bn']]);
});

it('searches and filters the admin list', function () {
    actingAsStaff('super-admin');
    makeCategory();
    makeCategory(['slug' => 'other', 'name_en' => 'Other', 'is_active' => false]);

    $this->getJson('/api/v1/admin/categories?q=oth')->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/admin/categories?is_active=1')->assertOk()->assertJsonPath('data.0.slug', 'sample');
});

it('refuses staff without the permission, and anyone not signed in', function () {
    $this->getJson('/api/v1/admin/categories')->assertStatus(401);

    actingAsStaff(null);   // a staff member with no role at all

    $this->getJson('/api/v1/admin/categories')->assertStatus(403);
    $this->postJson('/api/v1/admin/categories', ['slug' => 'x', 'name_en' => 'X', 'name_bn' => 'এক্স'])->assertStatus(403);
});

it('keeps path and depth right when creating and moving subtrees, and refuses cycles', function () {
    actingAsStaff('super-admin');
    $make = fn (string $slug, ?int $parent = null) => $this->postJson('/api/v1/admin/categories', [
        'slug' => $slug, 'name_en' => $slug, 'name_bn' => $slug, 'parent_id' => $parent,
    ])->assertCreated()->json('data');

    $a = $make('a');
    $b = $make('b', $a['id']);
    $c = $make('c', $b['id']);
    $d = $make('d');

    expect($c['path'])->toBe("{$a['id']}/{$b['id']}/{$c['id']}")->and($c['depth'])->toBe(2);

    $this->patchJson("/api/v1/admin/categories/{$b['id']}", ['parent_id' => $d['id']])
        ->assertOk()->assertJsonPath('data.path', "{$d['id']}/{$b['id']}")->assertJsonPath('data.depth', 1);
    $this->getJson("/api/v1/admin/categories/{$c['id']}")
        ->assertJsonPath('data.path', "{$d['id']}/{$b['id']}/{$c['id']}")->assertJsonPath('data.depth', 2);

    $this->patchJson("/api/v1/admin/categories/{$d['id']}", ['parent_id' => $c['id']])
        ->assertStatus(422)->assertJsonPath('code', 'CATEGORY_INVALID_PARENT');
    $this->patchJson("/api/v1/admin/categories/{$d['id']}", ['parent_id' => $d['id']])
        ->assertStatus(422)->assertJsonPath('code', 'CATEGORY_INVALID_PARENT');
});

it('serves a cached nested tree, a breadcrumb, and refreshes after writes', function () {
    actingAsStaff('super-admin');
    $a = $this->postJson('/api/v1/admin/categories', ['slug' => 'a', 'name_en' => 'A', 'name_bn' => 'এ'])->json('data');
    $b = $this->postJson('/api/v1/admin/categories', ['slug' => 'b', 'name_en' => 'B', 'name_bn' => 'বি', 'parent_id' => $a['id']])->json('data');

    $this->getJson('/api/v1/categories')->assertJsonPath('data.0.children.0.slug', 'b');
    $this->getJson('/api/v1/categories/b')->assertOk()->assertJsonPath('data.breadcrumb.0.slug', 'a');

    $this->patchJson("/api/v1/admin/categories/{$b['id']}", ['is_active' => false])->assertOk();
    $this->getJson('/api/v1/categories')->assertJsonPath('data.0.children', []);
    $this->getJson('/api/v1/categories/b')->assertNotFound();
});

it('reorders in one call and refuses to delete a category with children', function () {
    actingAsStaff('super-admin');
    $a = $this->postJson('/api/v1/admin/categories', ['slug' => 'a', 'name_en' => 'A', 'name_bn' => 'এ'])->json('data');
    $b = $this->postJson('/api/v1/admin/categories', ['slug' => 'b', 'name_en' => 'B', 'name_bn' => 'বি', 'parent_id' => $a['id']])->json('data');

    $this->putJson('/api/v1/admin/categories/reorder', ['items' => [['id' => $a['id'], 'sort_order' => 5], ['id' => $b['id'], 'sort_order' => 2]]])->assertOk();
    expect(Category::find($a['id'])->sort_order)->toBe(5)->and(Category::find($b['id'])->sort_order)->toBe(2);

    $this->deleteJson("/api/v1/admin/categories/{$a['id']}")->assertStatus(409)->assertJsonPath('code', 'CATEGORY_HAS_CHILDREN');
});
