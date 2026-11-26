<?php

use App\Modules\Catalog\Actions\CreateProduct;
use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Inventory\Database\Seeders\InventoryLocationSeeder;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\DB;

/*
| INV-01: the MAIN location, one counter row per variant, refusing to remove a stocked variant, the
| backfill command, and the storefront reading real availability.
*/

it('seeds one MAIN location, idempotently, from DatabaseSeeder', function () {
    $this->seed(InventoryLocationSeeder::class);
    $this->seed(InventoryLocationSeeder::class);
    $this->seed(DatabaseSeeder::class);

    expect(DB::table('inventory_locations')->pluck('code')->all())->toBe(['MAIN']);
});

it('creates a 0/0 counter row at MAIN for every variant a product create or update adds', function () {
    $this->seed(InventoryLocationSeeder::class);
    [$a, $b] = stockedVariants([0, 0], 'counters');
    $main = DB::table('inventory_locations')->where('code', 'MAIN')->value('id');

    expect(DB::table('inventories')->orderBy('variant_id')->get(['variant_id', 'location_id', 'on_hand', 'reserved'])->map(fn ($r) => (array) $r)->all())->toBe([
        ['variant_id' => $a, 'location_id' => $main, 'on_hand' => 0, 'reserved' => 0],
        ['variant_id' => $b, 'location_id' => $main, 'on_hand' => 0, 'reserved' => 0],
    ]);
});

it('creates the counter row in the product transaction: a failed product create leaves none', function () {
    stockedVariants([0], 'first');

    try {
        DB::transaction(function () {
            app(CreateProduct::class)->handle([
                'slug' => 'rolled-back', 'name_en' => 'Gone', 'name_bn' => 'নেই', 'category_id' => DB::table('categories')->value('id'), 'status' => 'active',
                'variants' => [['sku' => 'GONE-1', 'regular_price' => 100, 'selling_price' => 100]],
            ]);
            expect(DB::table('inventories')->count())->toBe(2);
            throw new RuntimeException('caller failed after the product was written');
        });
    } catch (RuntimeException) {
    }

    expect(DB::table('inventories')->count())->toBe(1)->and(ProductVariant::count())->toBe(1);
});

it('adds a counter row when an update adds a variant', function () {
    $this->seed(HouseVendorSeeder::class);
    actingAsStaff('product-manager');
    $category = $this->postJson('/api/v1/admin/categories', ['slug' => 'c', 'name_en' => 'C', 'name_bn' => 'সি'])->json('data.id');
    $size = $this->postJson('/api/v1/admin/attributes', ['code' => 'size', 'name_en' => 'Size', 'name_bn' => 'সাইজ', 'display_type' => 'text',
        'values' => [['value_en' => 'S', 'value_bn' => 'এস'], ['value_en' => 'M', 'value_bn' => 'এম']]])->json('data.values');
    $p = $this->postJson('/api/v1/admin/products', ['slug' => 'shirt', 'name_en' => 'Shirt', 'name_bn' => 'শার্ট', 'category_id' => $category, 'status' => 'active',
        'variants' => [['sku' => 'SH-S', 'regular_price' => 100, 'selling_price' => 100, 'attribute_value_ids' => [$size[0]['id']]]]])->assertCreated()->json('data');

    $res = $this->patchJson("/api/v1/admin/products/{$p['id']}", ['variants' => [
        ['id' => $p['variants'][0]['id']],
        ['sku' => 'SH-M', 'regular_price' => 100, 'selling_price' => 100, 'attribute_value_ids' => [$size[1]['id']]],
    ]])->assertOk();

    expect(DB::table('inventories')->orderBy('variant_id')->pluck('variant_id')->all())->toBe(array_column($res->json('data.variants'), 'id'));
});

it('refuses to remove a variant with stock on hand or reserved, and allows it once the stock is gone', function () {
    [$a, $b] = stockedVariants([3, 0], 'removal');
    $productId = ProductVariant::whereKey($a)->value('product_id');
    $keepOnly = fn (int $id) => $this->patchJson("/api/v1/admin/products/{$productId}", ['variants' => [['id' => $id]]]);

    $keepOnly($b)->assertStatus(409)->assertJsonPath('code', 'VARIANT_HAS_STOCK')->assertJsonPath('errors.skus', ['REMOVAL-0']);
    expect(ProductVariant::whereKey($a)->exists())->toBeTrue();

    app(StockLedger::class)->reserve([$a => 3], 'order', 'R-1');
    app(StockLedger::class)->commit('order', 'R-1');   // sold: on_hand 0
    app(StockLedger::class)->restock($a, 1, RestockReason::Return);
    app(StockLedger::class)->reserve([$a => 1], 'order', 'R-2');   // only reserved stock left
    $keepOnly($b)->assertStatus(409)->assertJsonPath('code', 'VARIANT_HAS_STOCK');

    app(StockLedger::class)->commit('order', 'R-2');
    $keepOnly($b)->assertOk();
    expect(ProductVariant::whereKey($a)->exists())->toBeFalse()
        ->and(DB::table('inventories')->where('variant_id', $a)->exists())->toBeTrue();   // history keeps its row
});

it('backfills missing counter rows with inventory:backfill-counters, idempotently', function () {
    [$a, $b, $c] = stockedVariants([4, 0, 0], 'backfill');
    DB::table('inventories')->whereIn('variant_id', [$b, $c])->delete();

    $this->artisan('inventory:backfill-counters')->assertSuccessful()->expectsOutputToContain('3 variant(s)');
    $this->artisan('inventory:backfill-counters')->assertSuccessful();

    expect(DB::table('inventories')->orderBy('variant_id')->pluck('on_hand', 'variant_id')->all())->toBe([$a => 4, $b => 0, $c => 0]);
});

it('shows real availability on the storefront list, filter and detail', function () {
    [$a, $b] = stockedVariants([0, 2], 'shop');
    $card = fn () => $this->getJson('/api/v1/products')->assertOk()->json('data.0.in_stock');
    $filtered = fn () => array_column($this->getJson('/api/v1/products?in_stock=1')->assertOk()->json('data'), 'slug');
    $detail = fn () => array_column($this->getJson('/api/v1/products/shop')->assertOk()->json('data.variants'), 'availability');

    expect($card())->toBeTrue()->and($filtered())->toBe(['shop'])
        ->and($detail())->toBe([['in_stock' => false, 'quantity' => 0], ['in_stock' => true, 'quantity' => 2]]);

    app(StockLedger::class)->reserve([$b => 2], 'order', 'SHOP-1');   // reserved stock is not for sale
    expect($card())->toBeFalse()->and($filtered())->toBe([])
        ->and($detail())->toBe([['in_stock' => false, 'quantity' => 0], ['in_stock' => false, 'quantity' => 0]]);

    app(StockLedger::class)->release('order', 'SHOP-1');
    expect($card())->toBeTrue()->and($filtered())->toBe(['shop']);
});
