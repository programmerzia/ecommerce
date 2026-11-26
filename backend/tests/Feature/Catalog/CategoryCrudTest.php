<?php

use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Queries\CategoryCatalog;
use App\Modules\Identity\Database\Seeders\RolesAndPermissionsSeeder;
use App\Platform\Audit\AuditLog;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;

/** Creates a category through the admin API (caller must be signed in as a writer) and returns its JSON data. */
function ccCreate(string $slug, ?int $parent = null, array $extra = []): array
{
    return test()->postJson('/api/v1/admin/categories', array_merge([
        'slug' => $slug, 'name_en' => ucfirst($slug), 'name_bn' => 'বাংলা-'.$slug, 'parent_id' => $parent,
    ], $extra))->assertCreated()->json('data');
}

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

// ---- Tree maths -------------------------------------------------------------

it('gives correct path and depth for a root, a child and a grandchild', function () {
    actingAsStaff('super-admin');
    $root = ccCreate('root');
    $child = ccCreate('child', $root['id']);
    $grand = ccCreate('grand', $child['id']);

    expect($root)->toMatchArray(['path' => (string) $root['id'], 'depth' => 0])
        ->and($child)->toMatchArray(['path' => "{$root['id']}/{$child['id']}", 'depth' => 1])
        ->and($grand)->toMatchArray(['path' => "{$root['id']}/{$child['id']}/{$grand['id']}", 'depth' => 2]);
});

it('rewrites path and depth of every descendant when a subtree moves under another root', function () {
    actingAsStaff('super-admin');
    $r1 = ccCreate('r1');
    $r2 = ccCreate('r2');
    $m = ccCreate('m', $r1['id']);
    $g = ccCreate('g', $m['id']);
    $gg = ccCreate('gg', $g['id']);

    $this->patchJson("/api/v1/admin/categories/{$m['id']}", ['parent_id' => $r2['id']])->assertOk()
        ->assertJsonPath('data.path', "{$r2['id']}/{$m['id']}")->assertJsonPath('data.depth', 1);

    $fresh = fn (array $c) => Category::query()->find($c['id']);

    expect($fresh($m)->path)->toBe("{$r2['id']}/{$m['id']}")
        ->and($fresh($m)->depth)->toBe(1)
        ->and($fresh($g)->path)->toBe("{$r2['id']}/{$m['id']}/{$g['id']}")
        ->and($fresh($g)->depth)->toBe(2)
        ->and($fresh($gg)->path)->toBe("{$r2['id']}/{$m['id']}/{$g['id']}/{$gg['id']}")
        ->and($fresh($gg)->depth)->toBe(3)
        ->and($fresh($r1)->path)->toBe((string) $r1['id'])
        ->and($fresh($r1)->depth)->toBe(0);

    $this->getJson("/api/v1/admin/categories/{$gg['id']}")
        ->assertJsonPath('data.path', "{$r2['id']}/{$m['id']}/{$g['id']}/{$gg['id']}")
        ->assertJsonPath('data.depth', 3);
});

it('moves a subtree to the top level when parent_id is null', function () {
    actingAsStaff('super-admin');
    $r = ccCreate('r');
    $c = ccCreate('c', $r['id']);
    $g = ccCreate('g', $c['id']);

    $this->patchJson("/api/v1/admin/categories/{$c['id']}", ['parent_id' => null])->assertOk()
        ->assertJsonPath('data.parent_id', null)
        ->assertJsonPath('data.path', (string) $c['id'])
        ->assertJsonPath('data.depth', 0);

    expect(Category::query()->find($g['id']))
        ->path->toBe("{$c['id']}/{$g['id']}")
        ->depth->toBe(1);
});

it('refuses to move a category under itself or under its own descendant, and changes nothing', function () {
    actingAsStaff('super-admin');
    $r = ccCreate('r');
    $c = ccCreate('c', $r['id']);
    $g = ccCreate('g', $c['id']);

    $snapshot = fn () => Category::query()->orderBy('id')->get(['id', 'parent_id', 'name_en', 'path', 'depth'])->toArray();
    $before = $snapshot();

    // Include a name change in the same request: the rollback must undo it too.
    $this->patchJson("/api/v1/admin/categories/{$c['id']}", ['parent_id' => $c['id'], 'name_en' => 'Hacked'])
        ->assertStatus(422)->assertJsonPath('code', 'CATEGORY_INVALID_PARENT');
    $this->patchJson("/api/v1/admin/categories/{$c['id']}", ['parent_id' => $g['id'], 'name_en' => 'Hacked'])
        ->assertStatus(422)->assertJsonPath('code', 'CATEGORY_INVALID_PARENT');
    $this->patchJson("/api/v1/admin/categories/{$r['id']}", ['parent_id' => $g['id']])
        ->assertStatus(422)->assertJsonPath('code', 'CATEGORY_INVALID_PARENT');

    expect($snapshot())->toBe($before);
});

// ---- Public tree and detail -------------------------------------------------

it('nests children in sort_order and hides inactive categories and everything under them', function () {
    actingAsStaff('super-admin');
    $a = ccCreate('a', null, ['sort_order' => 1]);
    ccCreate('b', $a['id'], ['sort_order' => 9]);
    ccCreate('c', $a['id'], ['sort_order' => 2]);
    ccCreate('x', $a['id'], ['sort_order' => 0, 'is_active' => false]);
    $off = ccCreate('off', null, ['sort_order' => 0, 'is_active' => false]);
    ccCreate('under-off', $off['id'], ['sort_order' => 0]);
    ccCreate('z-root', null, ['sort_order' => 3]);

    $tree = $this->getJson('/api/v1/categories')->assertOk()->json('data');

    expect(collect($tree)->pluck('slug')->all())->toBe(['a', 'z-root'])
        ->and(collect($tree[0]['children'])->pluck('slug')->all())->toBe(['c', 'b'])
        ->and(json_encode($tree))->not->toContain('"slug":"x"')
        ->and(json_encode($tree))->not->toContain('"slug":"off"')
        ->and(json_encode($tree))->not->toContain('under-off');
});

it('hides soft-deleted categories from the public tree and the detail page', function () {
    actingAsStaff('super-admin');
    $a = ccCreate('a');
    $b = ccCreate('b', $a['id']);

    $this->deleteJson("/api/v1/admin/categories/{$b['id']}")->assertOk();

    $this->getJson('/api/v1/categories')->assertOk()->assertJsonPath('data.0.children', []);
    $this->getJson('/api/v1/categories/b')->assertNotFound();
});

it('serves the public tree from cache on the second call', function () {
    actingAsStaff('super-admin');
    ccCreate('a');

    $this->getJson('/api/v1/categories')->assertOk();   // warms the cache
    expect(Cache::has(CategoryCatalog::TREE_KEY))->toBeTrue();

    DB::flushQueryLog();
    DB::enableQueryLog();
    $this->getJson('/api/v1/categories')->assertOk()->assertJsonCount(1, 'data');
    $categoryQueries = collect(DB::getQueryLog())->filter(fn ($q) => str_contains($q['query'], 'categories'))->count();
    DB::disableQueryLog();

    expect($categoryQueries)->toBe(0);
});

it('refreshes the cached tree after create, update, reorder and delete', function () {
    actingAsStaff('super-admin');
    $a = ccCreate('a', null, ['sort_order' => 1]);
    $b = ccCreate('b', null, ['sort_order' => 2]);

    $prime = function () {
        $this->getJson('/api/v1/categories')->assertOk();
        expect(Cache::has(CategoryCatalog::TREE_KEY))->toBeTrue();
    };

    $prime();
    ccCreate('c', null, ['sort_order' => 3]);
    expect(Cache::has(CategoryCatalog::TREE_KEY))->toBeFalse();
    $this->getJson('/api/v1/categories')->assertJsonCount(3, 'data');

    $prime();
    $this->patchJson("/api/v1/admin/categories/{$a['id']}", ['name_en' => 'Alpha'])->assertOk();
    expect(Cache::has(CategoryCatalog::TREE_KEY))->toBeFalse();
    $this->getJson('/api/v1/categories')->assertJsonPath('data.0.name_en', 'Alpha');

    $prime();
    $this->putJson('/api/v1/admin/categories/reorder', ['items' => [
        ['id' => $b['id'], 'sort_order' => 0],
        ['id' => $a['id'], 'sort_order' => 5],
    ]])->assertOk();
    expect(Cache::has(CategoryCatalog::TREE_KEY))->toBeFalse();
    $this->getJson('/api/v1/categories')->assertJsonPath('data.0.slug', 'b');

    $prime();
    $this->deleteJson("/api/v1/admin/categories/{$b['id']}")->assertOk();
    expect(Cache::has(CategoryCatalog::TREE_KEY))->toBeFalse();
    $slugs = collect($this->getJson('/api/v1/categories')->json('data'))->pluck('slug')->all();
    expect($slugs)->toBe(['c', 'a']);
});

it('shows a category, its breadcrumb and only its active children on the detail page', function () {
    actingAsStaff('super-admin');
    $a = ccCreate('a');
    $b = ccCreate('b', $a['id']);
    $c = ccCreate('c', $b['id'], ['sort_order' => 2]);
    ccCreate('e', $b['id'], ['sort_order' => 1]);
    ccCreate('d', $b['id'], ['sort_order' => 0, 'is_active' => false]);

    $detail = $this->getJson('/api/v1/categories/b')->assertOk()->json('data');
    expect(collect($detail['breadcrumb'])->pluck('slug')->all())->toBe(['a'])
        ->and(collect($detail['children'])->pluck('slug')->all())->toBe(['e', 'c']);

    $deep = $this->getJson('/api/v1/categories/c')->assertOk()->json('data');
    expect(collect($deep['breadcrumb'])->pluck('slug')->all())->toBe(['a', 'b'])
        ->and($deep['children'])->toBe([]);
});

it('404s for an active category under an inactive ancestor', function () {
    actingAsStaff('super-admin');
    $a = ccCreate('a', null, ['is_active' => false]);
    ccCreate('b', $a['id']);

    $this->getJson('/api/v1/categories/b')->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');
    $this->getJson('/api/v1/categories')->assertJsonPath('data', []);
});

// ---- Admin --------------------------------------------------------------------

it('answers 401 to every admin category route without a staff session', function () {
    $id = makeCategory(['slug' => 'unauth'])->id;

    $this->getJson('/api/v1/admin/categories')->assertStatus(401);
    $this->getJson("/api/v1/admin/categories/{$id}")->assertStatus(401);
    $this->postJson('/api/v1/admin/categories', ['slug' => 'x', 'name_en' => 'X', 'name_bn' => 'এক্স'])->assertStatus(401);
    $this->patchJson("/api/v1/admin/categories/{$id}", ['name_en' => 'Y'])->assertStatus(401);
    $this->putJson('/api/v1/admin/categories/reorder', ['items' => [['id' => $id, 'sort_order' => 1]]])->assertStatus(401);
    $this->deleteJson("/api/v1/admin/categories/{$id}")->assertStatus(401);

    expect(Category::find($id))->not->toBeNull();
});

it('lets a catalog viewer read but refuses every write with 403', function () {
    test()->seed(RolesAndPermissionsSeeder::class);
    Role::findOrCreate('catalog-viewer', 'staff')->givePermissionTo('catalog.view');
    $cat = makeCategory();
    actingAsStaff('catalog-viewer');

    $this->getJson('/api/v1/admin/categories')->assertOk();
    $this->getJson("/api/v1/admin/categories/{$cat->id}")->assertOk()->assertJsonPath('data.name_en', 'Sample');

    $this->postJson('/api/v1/admin/categories', ['slug' => 'nope', 'name_en' => 'N', 'name_bn' => 'ন'])->assertStatus(403);
    $this->patchJson("/api/v1/admin/categories/{$cat->id}", ['name_en' => 'Changed'])->assertStatus(403);
    $this->putJson('/api/v1/admin/categories/reorder', ['items' => [['id' => $cat->id, 'sort_order' => 9]]])->assertStatus(403);
    $this->deleteJson("/api/v1/admin/categories/{$cat->id}")->assertStatus(403);

    expect(Category::count())->toBe(1)
        ->and(Category::find($cat->id))->name_en->toBe('Sample')
        ->and(Category::find($cat->id))->sort_order->toBe(0);
});

it('validates a missing name_bn, an unknown parent_id and a duplicate slug on update', function () {
    actingAsStaff('super-admin');
    $a = ccCreate('a');
    $b = ccCreate('b');

    $this->postJson('/api/v1/admin/categories', ['slug' => 'fresh', 'name_en' => 'Fresh'])
        ->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonStructure(['errors' => ['name_bn']]);

    $this->postJson('/api/v1/admin/categories', ['slug' => 'fresh2', 'name_en' => 'F', 'name_bn' => 'ফ', 'parent_id' => 999999])
        ->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonStructure(['errors' => ['parent_id']]);

    $this->patchJson("/api/v1/admin/categories/{$b['id']}", ['slug' => $a['slug']])
        ->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonStructure(['errors' => ['slug']]);
});

it('filters the admin list by q (English or Bangla name), is_active and parent_id', function () {
    actingAsStaff('super-admin');
    $alpha = ccCreate('alpha');
    $beta = ccCreate('beta', $alpha['id']);
    ccCreate('gamma', null, ['is_active' => false, 'name_bn' => 'গামা-বিশেষ']);

    $slugs = fn (string $query) => collect($this->getJson('/api/v1/admin/categories'.$query)->assertOk()->json('data'))->pluck('slug')->sort()->values()->all();

    expect($slugs('?q=gamma'))->toBe(['gamma'])
        ->and($slugs('?q=বিশেষ'))->toBe(['gamma'])
        ->and($slugs('?is_active=0'))->toBe(['gamma'])
        ->and($slugs('?is_active=1'))->toBe(['alpha', 'beta'])
        ->and($slugs('?parent_id='.$alpha['id']))->toBe(['beta'])
        ->and($beta['depth'])->toBe(1);
});

it('reorders several rows in one call with one audit entry, and rejects unknown ids', function () {
    actingAsStaff('super-admin');
    $a = ccCreate('a', null, ['sort_order' => 1]);
    $b = ccCreate('b', null, ['sort_order' => 2]);
    $c = ccCreate('c', null, ['sort_order' => 3]);

    $this->putJson('/api/v1/admin/categories/reorder', ['items' => [
        ['id' => $a['id'], 'sort_order' => 30],
        ['id' => $b['id'], 'sort_order' => 10],
        ['id' => $c['id'], 'sort_order' => 20],
    ]])->assertOk();

    expect(Category::query()->whereIn('id', [$a['id'], $b['id'], $c['id']])->orderBy('id')->pluck('sort_order')->all())
        ->toBe([30, 10, 20])
        ->and(AuditLog::where('action', 'category.reordered')->count())->toBe(1);

    $this->putJson('/api/v1/admin/categories/reorder', ['items' => [
        ['id' => $a['id'], 'sort_order' => 1],
        ['id' => 999999, 'sort_order' => 2],
    ]])->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonStructure(['errors' => ['items.1.id']]);

    expect(Category::find($a['id'])->sort_order)->toBe(30)
        ->and(AuditLog::where('action', 'category.reordered')->count())->toBe(1);
});

it('refuses to delete a category with children, and deletes a leaf with an audit entry', function () {
    actingAsStaff('super-admin');
    $a = ccCreate('a');
    $b = ccCreate('b', $a['id']);

    $this->deleteJson("/api/v1/admin/categories/{$a['id']}")
        ->assertStatus(409)->assertJsonPath('code', 'CATEGORY_HAS_CHILDREN');
    expect(Category::find($a['id']))->not->toBeNull();

    $this->deleteJson("/api/v1/admin/categories/{$b['id']}")->assertOk();
    expect(Category::find($b['id']))->toBeNull()
        ->and(Category::withTrashed()->find($b['id']))->not->toBeNull()
        ->and(AuditLog::where('action', 'category.deleted')->where('subject_id', $b['id'])->exists())->toBeTrue()
        ->and(AuditLog::where('action', 'category.deleted')->where('subject_id', $a['id'])->exists())->toBeFalse();
});

it('returns name_en and name_bn in admin, public list and detail responses', function () {
    actingAsStaff('super-admin');
    $a = ccCreate('a', null, ['name_en' => 'Fashion', 'name_bn' => 'ফ্যাশন']);
    ccCreate('b', $a['id'], ['name_en' => 'Saree', 'name_bn' => 'শাড়ি']);

    $this->getJson("/api/v1/admin/categories/{$a['id']}")
        ->assertJsonPath('data.name_en', 'Fashion')->assertJsonPath('data.name_bn', 'ফ্যাশন');
    $this->getJson('/api/v1/admin/categories')
        ->assertJsonPath('data.0.name_en', 'Fashion')->assertJsonPath('data.0.name_bn', 'ফ্যাশন');
    $this->getJson('/api/v1/categories')
        ->assertJsonPath('data.0.name_en', 'Fashion')->assertJsonPath('data.0.name_bn', 'ফ্যাশন')
        ->assertJsonPath('data.0.children.0.name_en', 'Saree')->assertJsonPath('data.0.children.0.name_bn', 'শাড়ি');
    $this->getJson('/api/v1/categories/b')
        ->assertJsonPath('data.name_en', 'Saree')->assertJsonPath('data.name_bn', 'শাড়ি')
        ->assertJsonPath('data.breadcrumb.0.name_bn', 'ফ্যাশন');
});
