<?php

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use App\Modules\Catalog\Models\Attribute;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\Vendor;
use App\Platform\Audit\AuditLog;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

/*
| HTTP permutations of the admin product, image and attribute routes: authentication, the
| catalog.view / catalog.manage split, list filters and pagination, validation field paths,
| the money shape, update, status, delete and attribute CRUD.
|
| Invariants that ProductTest and ProductImageTest already cover (variant diff, swaps, SKU reuse
| across products, combinations, default flag, price audit, brand/category delete guards) are not
| repeated here.
*/

/** Seeds the vendor and categories/attributes as super-admin, and remembers their ids on the test. */
function ahpSetup(): void
{
    $t = test();
    $t->seed(HouseVendorSeeder::class);
    actingAsStaff('super-admin');

    $t->phones = $t->postJson('/api/v1/admin/categories', ['slug' => 'phones', 'name_en' => 'Phones', 'name_bn' => 'ফোন'])->json('data.id');
    $t->android = $t->postJson('/api/v1/admin/categories', ['slug' => 'android', 'name_en' => 'Android', 'name_bn' => 'অ্যান্ড্রয়েড', 'parent_id' => $t->phones])->json('data.id');
    $t->audio = $t->postJson('/api/v1/admin/categories', ['slug' => 'audio', 'name_en' => 'Audio', 'name_bn' => 'অডিও'])->json('data.id');

    $color = $t->postJson('/api/v1/admin/attributes', ['code' => 'color', 'name_en' => 'Color', 'name_bn' => 'রং', 'values' => [
        ['value_en' => 'Black', 'value_bn' => 'কালো'],
        ['value_en' => 'Gray', 'value_bn' => 'ধূসর'],
    ]])->json('data');
    $storage = $t->postJson('/api/v1/admin/attributes', ['code' => 'storage', 'name_en' => 'Storage', 'name_bn' => 'স্টোরেজ', 'values' => [
        ['value_en' => '256GB', 'value_bn' => '২৫৬জিবি'],
        ['value_en' => '512GB', 'value_bn' => '৫১২জিবি'],
    ]])->json('data');

    $t->colorId = $color['id'];
    $t->black = $color['values'][0]['id'];
    $t->gray = $color['values'][1]['id'];
    $t->gb256 = $storage['values'][0]['id'];
    $t->gb512 = $storage['values'][1]['id'];
}

function ahpPayload(array $overrides = []): array
{
    $t = test();

    return array_replace([
        'slug' => 'galaxy-s24', 'name_en' => 'Galaxy S24', 'name_bn' => 'গ্যালাক্সি এস২৪',
        'category_id' => $t->android, 'additional_category_ids' => [],
        'variants' => [
            ['sku' => 'S24-BLK-256', 'regular_price' => 18500000, 'selling_price' => 17299900, 'attribute_value_ids' => [$t->black, $t->gb256], 'is_default' => true],
        ],
    ], $overrides);
}

function ahpCreate(array $overrides = []): array
{
    return test()->postJson('/api/v1/admin/products', ahpPayload($overrides))->assertCreated()->json('data');
}

/** Every admin product, image and attribute route, with ids that exist. */
function ahpRoutes(int $product, int $image, int $attribute, int $value): array
{
    $p = '/api/v1/admin/products';
    $a = '/api/v1/admin/attributes';

    return [
        ['GET', $p], ['POST', $p], ['GET', "$p/$product"], ['PATCH', "$p/$product"], ['DELETE', "$p/$product"],
        ['POST', "$p/$product/images"], ['PUT', "$p/$product/images/reorder"], ['PATCH', "$p/$product/images/$image"], ['DELETE', "$p/$product/images/$image"],
        ['GET', $a], ['POST', $a], ['GET', "$a/$attribute"], ['PATCH', "$a/$attribute"], ['DELETE', "$a/$attribute"],
        ['POST', "$a/$attribute/values"], ['PATCH', "$a/$attribute/values/$value"], ['DELETE', "$a/$attribute/values/$value"],
    ];
}

/** Status of each route, keyed by "METHOD uri", so one failing route shows up in a diff. */
function ahpStatuses(array $routes): array
{
    $statuses = [];
    foreach ($routes as [$method, $uri]) {
        $statuses["$method $uri"] = test()->json($method, $uri, ['ids' => [1], 'name_en' => 'X'])->status();
    }

    return $statuses;
}

describe('authentication', function () {
    beforeEach(function () {
        ahpSetup();
        $this->product = ahpCreate();
        $this->image = ProductImage::forceCreate(['product_id' => $this->product['id'], 'path' => 'product/auth.jpg', 'sort_order' => 0])->id;
        $this->routes = ahpRoutes($this->product['id'], $this->image, $this->colorId, $this->black);

        // Drop the staff session that ahpSetup started, so requests arrive as a guest.
        $this->app['auth']->forgetGuards();
    });

    it('answers 401 to every admin product, image and attribute route without a token', function () {
        expect(ahpStatuses($this->routes))->toBe(array_fill_keys(array_map(fn ($r) => "$r[0] $r[1]", $this->routes), 401));
    });

    it('rejects a customer token on every admin route', function () {
        actingAsCustomer();

        expect(ahpStatuses($this->routes))->toBe(array_fill_keys(array_map(fn ($r) => "$r[0] $r[1]", $this->routes), 401));
    });

    it('refuses a staff member with no role on reads and writes alike', function () {
        actingAsStaff(null);

        $statuses = ahpStatuses($this->routes);
        expect(array_unique(array_values($statuses)))->toBe([403]);
    });
});

describe('staff with catalog.view only', function () {
    beforeEach(function () {
        ahpSetup();
        $this->product = ahpCreate();
        $this->image = ProductImage::forceCreate(['product_id' => $this->product['id'], 'path' => 'product/v.jpg', 'sort_order' => 0])->id;

        Role::findOrCreate('viewer', 'staff')->givePermissionTo(Permission::findOrCreate('catalog.view', 'staff'));
        actingAsStaff('viewer');
    });

    it('reads products, attributes and their values', function () {
        $this->getJson('/api/v1/admin/products')->assertOk();
        $this->getJson("/api/v1/admin/products/{$this->product['id']}")->assertOk();
        $this->getJson('/api/v1/admin/attributes')->assertOk();
        $this->getJson("/api/v1/admin/attributes/{$this->colorId}")->assertOk()->assertJsonCount(2, 'data.values');
    });

    it('gets 403 on every write route', function () {
        $p = "/api/v1/admin/products/{$this->product['id']}";
        $a = "/api/v1/admin/attributes/{$this->colorId}";
        $writes = [
            ['POST', '/api/v1/admin/products'], ['PATCH', $p], ['DELETE', $p],
            ['POST', "$p/images"], ['PUT', "$p/images/reorder"], ['PATCH', "$p/images/{$this->image}"], ['DELETE', "$p/images/{$this->image}"],
            ['POST', '/api/v1/admin/attributes'], ['PATCH', $a], ['DELETE', $a],
            ['POST', "$a/values"], ['PATCH', "$a/values/{$this->black}"], ['DELETE', "$a/values/{$this->black}"],
        ];

        $statuses = ahpStatuses($writes);
        expect($statuses)->toBe(array_fill_keys(array_map(fn ($r) => "$r[0] $r[1]", $writes), 403));

        // Nothing changed.
        expect(Product::whereKey($this->product['id'])->exists())->toBeTrue()
            ->and(Attribute::whereKey($this->colorId)->exists())->toBeTrue();
    });
});

describe('catalog', function () {
    beforeEach(function () {
        ahpSetup();
    });

    describe('list', function () {
        beforeEach(function () {
            $this->brand = Brand::create(['slug' => 'samsung', 'name_en' => 'Samsung', 'name_bn' => 'স্যামসাং']);

            // Galaxy: primary Android (child of Phones), additional Audio, branded, active.
            ahpCreate(['brand_id' => $this->brand->id, 'status' => 'active', 'additional_category_ids' => [$this->audio]]);
            // Buds: primary Audio, draft, no brand.
            ahpCreate(['slug' => 'buds-pro', 'name_en' => 'Buds Pro', 'name_bn' => 'বাডস প্রো', 'category_id' => $this->audio, 'status' => 'draft',
                'variants' => [['sku' => 'BUDS-1', 'regular_price' => 100000, 'selling_price' => 90000]]]);
            // Pixel: directly under Phones, draft, no brand.
            ahpCreate(['slug' => 'pixel-8', 'name_en' => 'Pixel 8', 'name_bn' => 'পিক্সেল ৮', 'category_id' => $this->phones, 'status' => 'draft',
                'variants' => [['sku' => 'PX8-1', 'regular_price' => 100000, 'selling_price' => 90000]]]);
        });

        $slugs = fn (array $query) => collect(test()->getJson('/api/v1/admin/products?'.http_build_query($query))->assertOk()->json('data'))
            ->pluck('slug')->sort()->values()->all();

        it('matches q against English name, Bangla name, slug and SKU', function () use ($slugs) {
            expect($slugs(['q' => 'Galaxy']))->toBe(['galaxy-s24'])
                ->and($slugs(['q' => 'গ্যালাক্সি']))->toBe(['galaxy-s24'])
                ->and($slugs(['q' => 'buds-pro']))->toBe(['buds-pro'])
                ->and($slugs(['q' => 'BUDS-1']))->toBe(['buds-pro'])
                ->and($slugs(['q' => 'S24-GRY']))->toBe([])
                ->and($slugs(['q' => 'S24-BLK']))->toBe(['galaxy-s24']);
        });

        it('filters by status', function () use ($slugs) {
            expect($slugs(['status' => 'active']))->toBe(['galaxy-s24'])
                ->and($slugs(['status' => 'draft']))->toBe(['buds-pro', 'pixel-8']);
        });

        it('filters by brand', function () use ($slugs) {
            expect($slugs(['brand_id' => $this->brand->id]))->toBe(['galaxy-s24']);
        });

        it('filters by category including descendants and additional categories', function () use ($slugs) {
            expect($slugs(['category_id' => $this->phones]))->toBe(['galaxy-s24', 'pixel-8'])   // Android is a child
                ->and($slugs(['category_id' => $this->android]))->toBe(['galaxy-s24'])
                ->and($slugs(['category_id' => $this->audio]))->toBe(['buds-pro', 'galaxy-s24']); // galaxy is additional
        });

        it('pages newest first, reports meta, and clamps per_page to 1..100', function () {
            $page = $this->getJson('/api/v1/admin/products?per_page=2&page=2')->assertOk();
            expect($page->json('meta'))->toBe(['current_page' => 2, 'per_page' => 2, 'total' => 3, 'last_page' => 2])
                ->and(array_column($page->json('data'), 'slug'))->toBe(['galaxy-s24']);

            $first = $this->getJson('/api/v1/admin/products?per_page=2')->assertOk();
            expect(array_column($first->json('data'), 'slug'))->toBe(['pixel-8', 'buds-pro']);

            $this->getJson('/api/v1/admin/products?per_page=500')->assertJsonPath('meta.per_page', 100);
            $this->getJson('/api/v1/admin/products?per_page=0')->assertJsonPath('meta.per_page', 1);
            $this->getJson('/api/v1/admin/products?per_page=-5')->assertJsonPath('meta.per_page', 1);
        });

        it('refuses an unknown status or category with a field path', function () {
            $this->getJson('/api/v1/admin/products?status=sold')->assertStatus(422)->assertJsonStructure(['errors' => ['status']]);
            $this->getJson('/api/v1/admin/products?category_id=999999')->assertStatus(422)->assertJsonStructure(['errors' => ['category_id']]);
        });
    });

    describe('create validation', function () {
        beforeEach(function () {
            $this->brandId = Brand::create(['slug' => 'nokia', 'name_en' => 'Nokia', 'name_bn' => 'নকিয়া'])->id;
        });

        it('refuses an invalid request with a 422 field path and writes nothing', function (Closure $mutate, string $errorKey) {
            $payload = ahpPayload();
            $mutate($payload, $this);

            $this->postJson('/api/v1/admin/products', $payload)
                ->assertStatus(422)
                ->assertJsonPath('code', 'VALIDATION_FAILED')
                ->assertJsonStructure(['errors' => [$errorKey]]);

            expect(Product::withTrashed()->count())->toBe(0);
        })->with([
            'missing name_bn' => [function (&$p) {
                unset($p['name_bn']);
            }, 'name_bn'],
            'missing variants' => [function (&$p) {
                unset($p['variants']);
            }, 'variants'],
            'float regular price' => [function (&$p) {
                $p['variants'][0]['regular_price'] = 99.5;
            }, 'variants.0.regular_price'],
            'float selling price' => [function (&$p) {
                $p['variants'][0]['selling_price'] = 99.5;
            }, 'variants.0.selling_price'],
            'negative selling price' => [function (&$p) {
                $p['variants'][0]['selling_price'] = -1;
            }, 'variants.0.selling_price'],
            'unknown category' => [function (&$p) {
                $p['category_id'] = 999999;
            }, 'category_id'],
            'unknown additional category' => [function (&$p) {
                $p['additional_category_ids'] = [999999];
            }, 'additional_category_ids.0'],
            'unknown brand' => [function (&$p) {
                $p['brand_id'] = 999999;
            }, 'brand_id'],
            'unknown attribute value' => [function (&$p, $t) {
                $p['variants'][0]['attribute_value_ids'] = [$t->black, 999999];
            }, 'variants.0.attribute_value_ids.1'],
        ]);

        it('refuses a SKU that a live product already uses', function () {
            ahpCreate();

            $this->postJson('/api/v1/admin/products', ahpPayload(['slug' => 'second']))
                ->assertStatus(422)
                ->assertJsonStructure(['errors' => ['variants.0.sku']]);

            expect(Product::count())->toBe(1);
        });

        it('ignores vendor_id in the request and assigns the house vendor', function () {
            $data = ahpCreate(['vendor_id' => 999]);

            expect($data['vendor_id'])->toBe(Vendor::houseId());
        });

        it('returns money as an integer amount with a currency, never a float', function () {
            $data = ahpCreate(['variants' => [
                ['sku' => 'M-1', 'regular_price' => 18500000, 'selling_price' => 17299900, 'attribute_value_ids' => [$this->black, $this->gb256], 'is_default' => true],
            ]]);
            $variant = $data['variants'][0];

            expect($variant['regular_price'])->toBe(['amount' => 18500000, 'currency' => 'BDT'])
                ->and($variant['selling_price'])->toBe(['amount' => 17299900, 'currency' => 'BDT'])
                ->and($variant['selling_price']['amount'])->toBeInt()
                ->and($data['min_price']['amount'])->toBeInt()
                ->and($data['max_price'])->toBe(['amount' => 17299900, 'currency' => 'BDT']);
        });
    });

    describe('update', function () {
        it('ignores vendor_id on update and keeps the house vendor', function () {
            $data = ahpCreate();

            $this->patchJson("/api/v1/admin/products/{$data['id']}", ['vendor_id' => 999, 'name_en' => 'Renamed'])
                ->assertOk()
                ->assertJsonPath('data.vendor_id', Vendor::houseId());
        });

        it('writes no price audit when a variant changes only non-price fields', function () {
            $data = ahpCreate();

            $this->patchJson("/api/v1/admin/products/{$data['id']}", ['variants' => [
                ['id' => $data['variants'][0]['id'], 'weight_grams' => 250, 'is_active' => false],
            ]])->assertOk()->assertJsonPath('data.variants.0.weight_grams', 250);

            expect(AuditLog::where('action', 'product_variant.price_changed')->count())->toBe(0)
                ->and(AuditLog::where('action', 'product.updated')->count())->toBe(1);
        });

        it('refuses to reuse the SKU of a variant removed from the same product', function () {
            $data = ahpCreate(['variants' => [
                ['sku' => 'A-1', 'regular_price' => 100, 'selling_price' => 100, 'attribute_value_ids' => [$this->black, $this->gb256], 'is_default' => true],
                ['sku' => 'A-2', 'regular_price' => 100, 'selling_price' => 100, 'attribute_value_ids' => [$this->gray, $this->gb512]],
            ]]);
            $url = "/api/v1/admin/products/{$data['id']}";

            $this->patchJson($url, ['variants' => [['id' => $data['variants'][0]['id']]]])->assertOk();

            $this->patchJson($url, ['variants' => [
                ['id' => $data['variants'][0]['id']],
                ['sku' => 'A-2', 'regular_price' => 100, 'selling_price' => 100, 'attribute_value_ids' => [$this->gray, $this->gb512]],
            ]])->assertStatus(422)->assertJsonStructure(['errors' => ['variants.1.sku']]);

            $this->getJson($url)->assertJsonCount(1, 'data.variants');
        });

        it('refuses a status outside the enum with a field path', function () {
            $data = ahpCreate();

            $this->patchJson("/api/v1/admin/products/{$data['id']}", ['status' => 'deleted'])
                ->assertStatus(422)->assertJsonStructure(['errors' => ['status']]);
        });
    });

    describe('status', function () {
        it('stamps published_at on the first move to active and keeps it through archive and reactivation', function () {
            $data = ahpCreate();
            $url = "/api/v1/admin/products/{$data['id']}";
            expect($data['published_at'])->toBeNull();

            $publishedAt = $this->patchJson($url, ['status' => 'active'])
                ->assertOk()->assertJsonPath('data.status', 'active')
                ->json('data.published_at');
            expect($publishedAt)->not->toBeNull();

            $this->patchJson($url, ['status' => 'archived'])
                ->assertOk()->assertJsonPath('data.status', 'archived')->assertJsonPath('data.published_at', $publishedAt);

            $this->patchJson($url, ['status' => 'active'])->assertJsonPath('data.published_at', $publishedAt);

            $this->patchJson($url, ['status' => 'archived'])->assertOk();
            $this->getJson('/api/v1/admin/products?status=archived')->assertJsonCount(1, 'data');
        });
    });

    describe('delete', function () {
        it('soft-deletes the product, hides it from the list and writes product.deleted', function () {
            $data = ahpCreate();

            $this->deleteJson("/api/v1/admin/products/{$data['id']}")->assertOk();

            $this->getJson('/api/v1/admin/products')->assertOk()->assertJsonCount(0, 'data')->assertJsonPath('meta.total', 0);
            expect(Product::withTrashed()->whereKey($data['id'])->exists())->toBeTrue()
                ->and(AuditLog::where('action', 'product.deleted')->where('subject_id', $data['id'])->count())->toBe(1);

            $this->deleteJson("/api/v1/admin/products/{$data['id']}")->assertNotFound();
        });
    });

    describe('attributes', function () {
        it('creates an attribute with inline values, then shows, renames and deletes it', function () {
            $created = $this->postJson('/api/v1/admin/attributes', [
                'code' => 'size', 'name_en' => 'Size', 'name_bn' => 'সাইজ', 'display_type' => 'text',
                'values' => [['value_en' => 'S', 'value_bn' => 'এস'], ['value_en' => 'M', 'value_bn' => 'এম']],
            ])->assertCreated()->assertJsonPath('data.code', 'size')->json('data');

            expect(array_column($created['values'], 'value_en'))->toBe(['S', 'M']);
            $id = $created['id'];

            $this->getJson("/api/v1/admin/attributes/{$id}")->assertOk()->assertJsonCount(2, 'data.values');

            $this->patchJson("/api/v1/admin/attributes/{$id}", ['name_en' => 'Size (EU)'])
                ->assertOk()->assertJsonPath('data.name_en', 'Size (EU)')->assertJsonPath('data.code', 'size');

            $this->patchJson("/api/v1/admin/attributes/{$id}", ['code' => 'color'])
                ->assertStatus(422)->assertJsonStructure(['errors' => ['code']]);
            $this->patchJson("/api/v1/admin/attributes/{$id}", ['display_type' => 'hologram'])
                ->assertStatus(422)->assertJsonStructure(['errors' => ['display_type']]);

            $this->deleteJson("/api/v1/admin/attributes/{$id}")->assertOk();
            $this->getJson("/api/v1/admin/attributes/{$id}")->assertNotFound();
            expect(AuditLog::where('action', 'attribute.deleted')->where('subject_id', $id)->count())->toBe(1);
        });

        it('refuses inline values that differ only by case, with the value path', function () {
            $this->postJson('/api/v1/admin/attributes', [
                'code' => 'material', 'name_en' => 'Material', 'name_bn' => 'উপাদান',
                'values' => [['value_en' => 'Steel', 'value_bn' => 'স্টিল'], ['value_en' => 'steel', 'value_bn' => 'স্টিল']],
            ])->assertStatus(422)->assertJsonStructure(['errors' => ['values.1.value_en']]);

            expect(Attribute::where('code', 'material')->exists())->toBeFalse();
        });
    });
});
