<?php

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use Illuminate\Support\Facades\DB;

/*
| CAT-05 / CAT-06: the public product list and detail. Products are created through the admin API,
| the same way the storefront data gets there.
*/

beforeEach(function () {
    $this->seed(HouseVendorSeeder::class);
    actingAsStaff('product-manager');

    $this->root = $this->postJson('/api/v1/admin/categories', ['slug' => 'electronics', 'name_en' => 'Electronics', 'name_bn' => 'ইলেকট্রনিক্স'])->json('data.id');
    $this->phones = $this->postJson('/api/v1/admin/categories', ['slug' => 'phones', 'name_en' => 'Phones', 'name_bn' => 'ফোন', 'parent_id' => $this->root])->json('data.id');
    $this->audio = $this->postJson('/api/v1/admin/categories', ['slug' => 'audio', 'name_en' => 'Audio', 'name_bn' => 'অডিও'])->json('data.id');
    $this->brand = $this->postJson('/api/v1/admin/brands', ['slug' => 'sony', 'name_en' => 'Sony', 'name_bn' => 'সনি'])->json('data.id');
    $this->color = $this->postJson('/api/v1/admin/attributes', [
        'code' => 'color', 'name_en' => 'Color', 'name_bn' => 'রং', 'display_type' => 'swatch',
        'values' => [['value_en' => 'Black', 'value_bn' => 'কালো', 'swatch_hex' => '#000000'], ['value_en' => 'Red', 'value_bn' => 'লাল', 'swatch_hex' => '#ff0000']],
    ])->json('data');
    $this->seq = 0;
});

function mkProduct(array $over = []): array
{
    $n = ++test()->seq;
    $data = array_replace_recursive([
        'slug' => "p-{$n}", 'name_en' => "Product {$n}", 'name_bn' => "পণ্য {$n}", 'category_id' => test()->phones, 'status' => 'active',
        'variants' => [['sku' => "SKU-{$n}", 'regular_price' => 1000000, 'selling_price' => 900000, 'purchase_cost' => 123400]],
    ], $over);
    if (isset($over['variants'])) {
        $data['variants'] = $over['variants'];
    }

    return test()->postJson('/api/v1/admin/products', $data)->assertCreated()->json('data');
}

it('lists only active products with an active variant, never leaking purchase_cost', function () {
    mkProduct(['slug' => 'visible']);
    mkProduct(['slug' => 'a-draft', 'status' => 'draft']);
    mkProduct(['slug' => 'archived', 'status' => 'archived']);
    mkProduct(['slug' => 'no-active-variant', 'variants' => [['sku' => 'NAV-1', 'regular_price' => 100, 'selling_price' => 100, 'is_active' => false]]]);
    $deleted = mkProduct(['slug' => 'deleted']);
    $this->deleteJson("/api/v1/admin/products/{$deleted['id']}")->assertOk();

    $res = $this->getJson('/api/v1/products')->assertOk();

    expect(array_column($res->json('data'), 'slug'))->toBe(['visible'])
        ->and($res->json('meta.total'))->toBe(1)
        ->and($res->json('data.0.selling_price'))->toBe(['amount' => 900000, 'currency' => 'BDT'])
        ->and($res->json('data.0.discount_percent'))->toBe(10)
        ->and($res->getContent())->not->toContain('purchase_cost')->not->toContain('123400');
    $res->assertJsonStructure(['facets' => ['brands', 'price' => ['min', 'max'], 'attributes', 'categories']]);
});

it('filters by category including descendants, brand, price, attribute and sorts', function () {
    $black = $this->color['values'][0]['id'];
    $red = $this->color['values'][1]['id'];
    mkProduct(['slug' => 'cheap-phone', 'brand_id' => $this->brand, 'variants' => [['sku' => 'C-1', 'regular_price' => 500000, 'selling_price' => 400000, 'attribute_value_ids' => [$black]]]]);
    mkProduct(['slug' => 'dear-phone', 'variants' => [['sku' => 'D-1', 'regular_price' => 900000, 'selling_price' => 900000, 'attribute_value_ids' => [$red]]]]);
    mkProduct(['slug' => 'speaker', 'category_id' => $this->audio, 'variants' => [['sku' => 'S-1', 'regular_price' => 100000, 'selling_price' => 100000]]]);

    $slugs = fn ($qs) => array_column($this->getJson("/api/v1/products?{$qs}")->assertOk()->json('data'), 'slug');

    expect($slugs('category=electronics&sort=price_asc'))->toBe(['cheap-phone', 'dear-phone'])
        ->and($slugs('category=phones&sort=price_desc'))->toBe(['dear-phone', 'cheap-phone'])
        ->and($slugs('category=nope'))->toBe([])
        ->and($slugs('brand=sony'))->toBe(['cheap-phone'])
        ->and($slugs('min_price=500000&max_price=950000'))->toBe(['dear-phone'])
        ->and($slugs('attr[color]=red'))->toBe(['dear-phone'])
        ->and($slugs('attr[color]=red,black&sort=price_asc'))->toBe(['cheap-phone', 'dear-phone'])
        ->and($slugs('on_sale=1'))->toBe(['cheap-phone'])
        ->and($slugs('in_stock=1&category=audio'))->toBe(['speaker']);

    $this->getJson('/api/v1/products?sort=bogus')->assertStatus(422);

    $facets = $this->getJson('/api/v1/products?category=electronics')->json('facets');
    expect($facets['brands'])->toHaveCount(1)->and($facets['brands'][0]['count'])->toBe(1)
        ->and(array_column($facets['categories'], 'count', 'slug'))->toBe(['phones' => 2])
        ->and($facets['attributes'][0]['code'])->toBe('color')
        ->and(array_column($facets['attributes'][0]['values'], 'count', 'value_en'))->toBe(['Black' => 1, 'Red' => 1])
        ->and($facets['price']['min']['amount'])->toBe(400000)->and($facets['price']['max']['amount'])->toBe(900000);
});

it('keeps the query count constant whatever the page size', function () {
    foreach (range(1, 20) as $i) {
        mkProduct(['brand_id' => $this->brand, 'variants' => [['sku' => "Q-{$i}-1", 'regular_price' => 100000, 'selling_price' => 90000, 'attribute_value_ids' => [$this->color['values'][0]['id']]], ['sku' => "Q-{$i}-2", 'regular_price' => 200000, 'selling_price' => 190000, 'attribute_value_ids' => [$this->color['values'][1]['id']]]]]);
    }

    $count = function (string $qs) {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson("/api/v1/products?{$qs}")->assertOk();

        return count(DB::getQueryLog());
    };
    $small = $count('per_page=2');
    $large = $count('per_page=20');

    expect($large)->toBe($small)->and($large)->toBeLessThanOrEqual(12);
});

it('shows a product detail with the attribute matrix, hides non-public ones and leaks no cost', function () {
    $black = $this->color['values'][0]['id'];
    $red = $this->color['values'][1]['id'];
    mkProduct(['slug' => 'xm5', 'brand_id' => $this->brand, 'description_en' => 'Great', 'variants' => [
        ['sku' => 'X-B', 'regular_price' => 100000, 'selling_price' => 90000, 'is_default' => true, 'attribute_value_ids' => [$black]],
        ['sku' => 'X-R', 'regular_price' => 100000, 'selling_price' => 100000, 'attribute_value_ids' => [$red], 'is_active' => false],
    ]]);

    DB::flushQueryLog();
    DB::enableQueryLog();
    $res = $this->getJson('/api/v1/products/xm5')->assertOk();
    $detailQueries = count(DB::getQueryLog());
    DB::disableQueryLog();

    expect($detailQueries)->toBeLessThanOrEqual(8)
        ->and($res->json('data.brand.slug'))->toBe('sony')
        ->and(array_column($res->json('data.breadcrumb'), 'slug'))->toBe(['electronics', 'phones'])
        ->and($res->json('data.attributes.0.values'))->toHaveCount(2)
        ->and($res->json('data.variants.0.attribute_value_ids'))->toBe([$black])
        ->and($res->json('data.variants.0.availability'))->toBe(['in_stock' => true, 'quantity' => null])
        ->and($res->json('data.variants.1.availability.in_stock'))->toBeFalse()
        ->and($res->json('data.rating'))->toEqual(['average' => 0, 'count' => 0])
        ->and($res->getContent())->not->toContain('purchase_cost');

    mkProduct(['slug' => 'draft-one', 'status' => 'draft']);
    $this->getJson('/api/v1/products/draft-one')->assertNotFound();
    $this->getJson('/api/v1/products/missing')->assertNotFound();
    $archived = mkProduct(['slug' => 'old-one']);
    $this->patchJson("/api/v1/admin/products/{$archived['id']}", ['status' => 'archived'])->assertOk();
    $this->getJson('/api/v1/products/old-one')->assertNotFound();
});
