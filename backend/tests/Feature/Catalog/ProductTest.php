<?php

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use App\Modules\Catalog\Models\Attribute;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Catalog\Models\Vendor;
use App\Platform\Audit\AuditLog;
use App\Platform\Money\Money;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

/*
| CAT-03 invariants: at least one variant, unique SKUs (never reused), selling <= regular,
| unique attribute combinations, one default, the update diff, price audits, delete guards.
*/

beforeEach(function () {
    $this->seed(HouseVendorSeeder::class);
    actingAsStaff('super-admin');

    $this->phones = $this->postJson('/api/v1/admin/categories', ['slug' => 'phones', 'name_en' => 'Phones', 'name_bn' => 'ফোন'])->json('data.id');
    $this->android = $this->postJson('/api/v1/admin/categories', ['slug' => 'android', 'name_en' => 'Android', 'name_bn' => 'অ্যান্ড্রয়েড', 'parent_id' => $this->phones])->json('data.id');
    $this->audio = $this->postJson('/api/v1/admin/categories', ['slug' => 'audio', 'name_en' => 'Audio', 'name_bn' => 'অডিও'])->json('data.id');

    $color = $this->postJson('/api/v1/admin/attributes', ['code' => 'color', 'name_en' => 'Color', 'name_bn' => 'রং', 'display_type' => 'swatch', 'values' => [
        ['value_en' => 'Black', 'value_bn' => 'কালো', 'swatch_hex' => '#000000'],
        ['value_en' => 'Gray', 'value_bn' => 'ধূসর'],
    ]])->json('data.values');
    $storage = $this->postJson('/api/v1/admin/attributes', ['code' => 'storage', 'name_en' => 'Storage', 'name_bn' => 'স্টোরেজ', 'values' => [
        ['value_en' => '256GB', 'value_bn' => '২৫৬জিবি'],
        ['value_en' => '512GB', 'value_bn' => '৫১২জিবি'],
    ]])->json('data.values');

    $this->black = $color[0]['id'];
    $this->gray = $color[1]['id'];
    $this->gb256 = $storage[0]['id'];
    $this->gb512 = $storage[1]['id'];
});

function ptPayload(array $overrides = []): array
{
    $t = test();

    return array_replace([
        'slug' => 'galaxy-s24', 'name_en' => 'Galaxy S24', 'name_bn' => 'গ্যালাক্সি এস২৪',
        'category_id' => $t->android, 'additional_category_ids' => [$t->audio],
        'variants' => [
            ['sku' => 'S24-BLK-256', 'regular_price' => 18500000, 'selling_price' => 17299900, 'purchase_cost' => 15000000, 'attribute_value_ids' => [$t->black, $t->gb256]],
            ['sku' => 'S24-GRY-512', 'regular_price' => 20500000, 'selling_price' => 19499900, 'attribute_value_ids' => [$t->gray, $t->gb512], 'is_default' => true],
        ],
    ], $overrides);
}

function ptCreate(array $overrides = []): array
{
    return test()->postJson('/api/v1/admin/products', ptPayload($overrides))->assertCreated()->json('data');
}

it('creates a product with nested variants for the house vendor', function () {
    $data = ptCreate();

    expect($data['vendor_id'])->toBe(Vendor::houseId())
        ->and($data['status'])->toBe('draft')
        ->and($data['published_at'])->toBeNull()
        ->and($data['category']['slug'])->toBe('android')
        ->and(array_column($data['additional_categories'], 'slug'))->toBe(['audio'])
        ->and($data['min_price'])->toBe(['amount' => 17299900, 'currency' => 'BDT'])
        ->and($data['max_price'])->toBe(['amount' => 19499900, 'currency' => 'BDT'])
        ->and($data['variants'])->toHaveCount(2)
        ->and($data['variants'][0]['is_default'])->toBeFalse()
        ->and($data['variants'][1]['is_default'])->toBeTrue()
        ->and($data['variants'][0]['discount_percent'])->toBe(6)              // 6.48% rounded down
        ->and($data['variants'][0]['purchase_cost'])->toBe(['amount' => 15000000, 'currency' => 'BDT'])
        ->and($data['variants'][1]['purchase_cost'])->toBeNull()
        ->and(array_column($data['variants'][0]['attributes'], 'code'))->toBe(['color', 'storage']);

    // The primary category is in product_categories too, so one join answers "in this category".
    expect(DB::table('product_categories')->where('product_id', $data['id'])->pluck('category_id')->sort()->values()->all())
        ->toBe(collect([$this->android, $this->audio])->sort()->values()->all());
    expect(AuditLog::where('action', 'product.created')->first()->new_values['variants'])->toHaveCount(2);
});

it('makes the first variant the default when none is flagged, and stamps published_at on activation', function () {
    $payload = ptPayload(['status' => 'active']);
    unset($payload['variants'][1]['is_default']);

    $data = $this->postJson('/api/v1/admin/products', $payload)->assertCreated()->json('data');

    expect(array_column($data['variants'], 'is_default'))->toBe([true, false])
        ->and($data['published_at'])->not->toBeNull();
});

it('refuses a product whose variants break an invariant, and writes nothing', function (Closure $mutate, string $errorKey) {
    $payload = ptPayload();
    $mutate($payload, $this);

    $this->postJson('/api/v1/admin/products', $payload)
        ->assertStatus(422)
        ->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonStructure(['errors' => [$errorKey]]);

    expect(Product::withTrashed()->count())->toBe(0)->and(ProductVariant::withTrashed()->count())->toBe(0);
})->with([
    'no variants' => [function (&$p) {
        $p['variants'] = [];
    }, 'variants'],
    'selling above regular' => [function (&$p) {
        $p['variants'][0]['selling_price'] = 18500001;
    }, 'variants.0.selling_price'],
    'same sku twice' => [function (&$p) {
        $p['variants'][1]['sku'] = 's24-blk-256';
    }, 'variants.1.sku'],
    'same combination twice' => [function (&$p, $t) {
        $p['variants'][1]['attribute_value_ids'] = [$t->gb256, $t->black];
    }, 'variants.1.attribute_value_ids'],
    'different attribute sets' => [function (&$p, $t) {
        $p['variants'][1]['attribute_value_ids'] = [$t->gray];
    }, 'variants'],
    'two values of one attribute' => [function (&$p, $t) {
        $p['variants'][0]['attribute_value_ids'] = [$t->black, $t->gray];
        $p['variants'][1]['attribute_value_ids'] = [$t->gb256, $t->gb512];
    }, 'variants.0.attribute_value_ids'],
    'two defaults' => [function (&$p) {
        $p['variants'][0]['is_default'] = true;
    }, 'variants'],
]);

it('refuses a SKU that another product uses, even after that variant was removed', function () {
    $first = ptCreate();
    $this->patchJson("/api/v1/admin/products/{$first['id']}", ['variants' => [['id' => $first['variants'][1]['id']]]])->assertOk();
    expect(ProductVariant::onlyTrashed()->value('sku'))->toBe('S24-BLK-256');

    $this->postJson('/api/v1/admin/products', ptPayload(['slug' => 'other', 'variants' => [
        ['sku' => 'S24-BLK-256', 'regular_price' => 100, 'selling_price' => 100],
    ]]))->assertStatus(422)->assertJsonStructure(['errors' => ['variants.0.sku']]);
});

it('applies the variant diff in one update: change, add and remove by id', function () {
    $data = ptCreate();
    [$keep, $drop] = [$data['variants'][0]['id'], $data['variants'][1]['id']];   // $drop is the default

    $image = ProductImage::forceCreate(['product_id' => $data['id'], 'variant_id' => $drop, 'path' => 'product/x.jpg', 'sort_order' => 0]);

    $updated = $this->patchJson("/api/v1/admin/products/{$data['id']}", ['variants' => [
        ['id' => $keep, 'selling_price' => 16999900],
        ['sku' => 'S24-GRY-256', 'regular_price' => 18500000, 'selling_price' => 18500000, 'attribute_value_ids' => [$this->gray, $this->gb256]],
    ]])->assertOk()->json('data');

    expect(array_column($updated['variants'], 'sku'))->toBe(['S24-BLK-256', 'S24-GRY-256'])
        ->and($updated['variants'][0]['id'])->toBe($keep)
        ->and($updated['variants'][0]['is_default'])->toBeTrue()          // the default was removed: the first takes over
        ->and($updated['variants'][0]['regular_price']['amount'])->toBe(18500000)   // fields not sent are kept
        ->and($updated['min_price']['amount'])->toBe(16999900)
        ->and($updated['max_price']['amount'])->toBe(18500000);

    // Removed safely: soft-deleted with its SKU and values intact, its image back in the plain gallery.
    $removed = ProductVariant::onlyTrashed()->with('attributeValues')->findOrFail($drop);
    expect($removed->sku)->toBe('S24-GRY-512')
        ->and($removed->attributeValues)->toHaveCount(2)
        ->and($image->refresh()->variant_id)->toBeNull();

    $audit = AuditLog::where('action', 'product_variant.price_changed')->sole();
    expect($audit->subject_id)->toBe($keep)
        ->and($audit->old_values['selling_price'])->toBe(['amount' => 17299900, 'currency' => 'BDT'])
        ->and($audit->new_values['selling_price'])->toBe(['amount' => 16999900, 'currency' => 'BDT'])
        ->and(AuditLog::where('action', 'product.updated')->sole()->new_values)
        ->toMatchArray(['variants_added' => ['S24-GRY-256'], 'variants_removed' => ['S24-GRY-512']]);
});

it('checks selling <= regular against the merged state when only one price is sent', function () {
    $data = ptCreate();

    $this->patchJson("/api/v1/admin/products/{$data['id']}", ['variants' => [
        ['id' => $data['variants'][0]['id'], 'regular_price' => 100],
        ['id' => $data['variants'][1]['id']],
    ]])->assertStatus(422)->assertJsonStructure(['errors' => ['variants.0.selling_price']]);

    expect(ProductVariant::find($data['variants'][0]['id'])->regular_price->poisha)->toBe(18500000);
});

it('swaps SKUs, combinations and the default between two variants in one request', function () {
    $data = ptCreate();
    [$a, $b] = $data['variants'];

    $updated = $this->patchJson("/api/v1/admin/products/{$data['id']}", ['variants' => [
        ['id' => $a['id'], 'sku' => $b['sku'], 'attribute_value_ids' => [$this->gray, $this->gb512], 'is_default' => true],
        ['id' => $b['id'], 'sku' => $a['sku'], 'attribute_value_ids' => [$this->black, $this->gb256]],
    ]])->assertOk()->json('data.variants');

    expect($updated[0]['sku'])->toBe('S24-GRY-512')->and($updated[0]['is_default'])->toBeTrue()
        ->and($updated[1]['sku'])->toBe('S24-BLK-256')->and($updated[1]['is_default'])->toBeFalse();
});

it('refuses a variant id of another product and keeps variants when they are not sent', function () {
    $data = ptCreate();
    $other = ptCreate(['slug' => 'other', 'variants' => [['sku' => 'OTHER-1', 'regular_price' => 100, 'selling_price' => 90]]]);

    $this->patchJson("/api/v1/admin/products/{$data['id']}", ['variants' => [['id' => $other['variants'][0]['id']]]])
        ->assertStatus(422)->assertJsonStructure(['errors' => ['variants.0.id']]);

    $this->patchJson("/api/v1/admin/products/{$data['id']}", ['name_en' => 'Renamed', 'category_id' => $this->audio])
        ->assertOk()
        ->assertJsonPath('data.name_en', 'Renamed')
        ->assertJsonCount(2, 'data.variants')
        ->assertJsonPath('data.additional_categories', []);   // audio is now the primary
});

it('enforces the variant invariants in the database too', function () {
    $product = Product::findOrFail(ptCreate()['id']);
    $insert = fn (array $row) => DB::table('product_variants')->insert($row + [
        'product_id' => $product->id, 'regular_price' => '10.00', 'selling_price' => '10.00', 'combination_key' => 'x',
    ]);

    expect(fn () => $insert(['sku' => 'DB-1', 'selling_price' => '10.01']))->toThrow(QueryException::class)   // CHECK
        ->and(fn () => $insert(['sku' => 'S24-BLK-256', 'combination_key' => 'y']))->toThrow(QueryException::class)   // SKU
        ->and(fn () => $insert(['sku' => 'DB-2', 'is_default' => true]))->toThrow(QueryException::class)   // second live default
        ->and(fn () => $insert(['sku' => 'DB-3', 'combination_key' => $product->variants()->value('combination_key')]))->toThrow(QueryException::class);

    // A soft-deleted row frees its combination and default slot.
    DB::table('product_variants')->where('product_id', $product->id)->update(['deleted_at' => now()]);
    $insert(['sku' => 'DB-4', 'is_default' => true, 'combination_key' => '']);
    expect(ProductVariant::where('product_id', $product->id)->count())->toBe(1);
});

it('filters the admin list by q (including SKU), status, category with descendants and brand', function () {
    $brand = Brand::create(['slug' => 'samsung', 'name_en' => 'Samsung', 'name_bn' => 'স্যামসাং']);
    ptCreate(['brand_id' => $brand->id, 'status' => 'active']);
    ptCreate(['slug' => 'buds', 'name_en' => 'Buds', 'category_id' => $this->audio, 'additional_category_ids' => [],
        'variants' => [['sku' => 'BUDS-1', 'regular_price' => 100, 'selling_price' => 100]]]);

    $slugs = fn (string $query) => array_column($this->getJson("/api/v1/admin/products?{$query}")->assertOk()->json('data'), 'slug');

    expect($slugs('q=S24-GRY'))->toBe(['galaxy-s24'])
        ->and($slugs('status=draft'))->toBe(['buds'])
        ->and($slugs("category_id={$this->phones}"))->toBe(['galaxy-s24'])     // listed under the child category
        ->and($slugs("category_id={$this->audio}"))->toBe(['buds', 'galaxy-s24']) // primary or additional
        ->and($slugs("brand_id={$brand->id}"))->toBe(['galaxy-s24']);
});

it('soft-deletes a product, and only live products block deleting their category or brand', function () {
    $brand = Brand::create(['slug' => 'samsung', 'name_en' => 'Samsung', 'name_bn' => 'স্যামসাং']);
    $data = ptCreate(['brand_id' => $brand->id, 'status' => 'archived']);

    $this->deleteJson("/api/v1/admin/categories/{$this->android}")->assertStatus(409)->assertJsonPath('code', 'CATEGORY_HAS_PRODUCTS');
    $this->deleteJson("/api/v1/admin/categories/{$this->audio}")->assertStatus(409)->assertJsonPath('code', 'CATEGORY_HAS_PRODUCTS');
    $this->deleteJson("/api/v1/admin/brands/{$brand->id}")->assertStatus(409)->assertJsonPath('code', 'BRAND_HAS_PRODUCTS');

    $this->deleteJson("/api/v1/admin/products/{$data['id']}")->assertOk();
    $this->getJson("/api/v1/admin/products/{$data['id']}")->assertNotFound();
    expect(Product::withTrashed()->count())->toBe(1)->and(ProductVariant::count())->toBe(2);

    $this->deleteJson("/api/v1/admin/categories/{$this->audio}")->assertOk();
    $this->deleteJson("/api/v1/admin/brands/{$brand->id}")->assertOk();
});

it('lets catalog.view read but not write, and refuses guests', function () {
    $id = ptCreate()['id'];

    actingAsStaff('inventory-manager');   // catalog.view only
    $this->getJson('/api/v1/admin/products')->assertOk();
    $this->getJson("/api/v1/admin/products/{$id}")->assertOk();
    $this->postJson('/api/v1/admin/products', ptPayload(['slug' => 'x']))->assertForbidden();
    $this->patchJson("/api/v1/admin/products/{$id}", ['name_en' => 'X'])->assertForbidden();
    $this->deleteJson("/api/v1/admin/products/{$id}")->assertForbidden();

    actingAsStaff('product-manager');
    $this->patchJson("/api/v1/admin/products/{$id}", ['name_en' => 'X'])->assertOk();
});

it('derives the discount from integer poisha, never overstating it', function () {
    expect(ProductVariant::discountPercent(Money::fromPoisha(4200000), Money::fromPoisha(3699000)))->toBe(11)
        ->and(ProductVariant::discountPercent(Money::fromPoisha(100), Money::fromPoisha(100)))->toBe(0)
        ->and(ProductVariant::discountPercent(Money::fromPoisha(0), Money::fromPoisha(0)))->toBe(0);
});

it('lists attributes, refuses deleting values in use (removed variants included)', function () {
    $data = ptCreate();
    $colorId = Attribute::where('code', 'color')->value('id');

    $this->getJson('/api/v1/admin/attributes')->assertOk()->assertJsonCount(2, 'data')->assertJsonCount(2, 'data.0.values');
    $this->postJson('/api/v1/admin/attributes', ['code' => 'color', 'name_en' => 'C', 'name_bn' => 'C'])->assertStatus(422);
    $this->postJson("/api/v1/admin/attributes/{$colorId}/values", ['value_en' => 'black', 'value_bn' => 'x'])->assertStatus(422);

    $this->patchJson("/api/v1/admin/products/{$data['id']}", ['variants' => [['id' => $data['variants'][1]['id']]]])->assertOk();
    $this->deleteJson("/api/v1/admin/attributes/{$colorId}/values/{$this->black}")->assertStatus(409)->assertJsonPath('code', 'ATTRIBUTE_IN_USE');
    $this->deleteJson("/api/v1/admin/attributes/{$colorId}")->assertStatus(409)->assertJsonPath('code', 'ATTRIBUTE_IN_USE');

    $red = $this->postJson("/api/v1/admin/attributes/{$colorId}/values", ['value_en' => 'Red', 'value_bn' => 'লাল', 'swatch_hex' => '#FF0000'])
        ->assertCreated()->assertJsonPath('data.sort_order', 2)->json('data.id');
    $this->patchJson("/api/v1/admin/attributes/{$colorId}/values/{$red}", ['value_bn' => 'লাল রং'])->assertOk()->assertJsonPath('data.value_bn', 'লাল রং');
    $this->deleteJson("/api/v1/admin/attributes/{$colorId}/values/{$red}")->assertOk();

    $size = $this->postJson('/api/v1/admin/attributes', ['code' => 'size', 'name_en' => 'Size', 'name_bn' => 'সাইজ', 'values' => [['value_en' => 'XL', 'value_bn' => 'এক্সএল']]])
        ->assertCreated()->json('data.id');
    $this->deleteJson("/api/v1/admin/attributes/{$size}")->assertOk();
    $this->deleteJson("/api/v1/admin/attributes/{$colorId}/values/{$this->gb256}")->assertNotFound();   // scoped binding

    actingAsStaff('inventory-manager');
    $this->getJson('/api/v1/admin/attributes')->assertOk();
    $this->postJson('/api/v1/admin/attributes', ['code' => 'm', 'name_en' => 'M', 'name_bn' => 'M'])->assertForbidden();
});
