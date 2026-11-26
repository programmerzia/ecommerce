<?php

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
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

/** Puts stock on a product's variants (all of them, or the one at `$index`). Products start with none. */
function stockUp(array $product, int $quantity = 10, ?int $index = null): void
{
    $variants = $index === null ? $product['variants'] : [$product['variants'][$index]];
    foreach ($variants as $v) {
        app(StockLedger::class)->restock($v['id'], $quantity, RestockReason::Opening);
    }
}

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
    stockUp(mkProduct(['slug' => 'speaker', 'category_id' => $this->audio, 'variants' => [['sku' => 'S-1', 'regular_price' => 100000, 'selling_price' => 100000]]]));

    $slugs = fn ($qs) => array_column($this->getJson("/api/v1/products?{$qs}")->assertOk()->json('data'), 'slug');

    expect($slugs('category=electronics&sort=price_asc'))->toBe(['cheap-phone', 'dear-phone'])
        ->and($slugs('category=phones&sort=price_desc'))->toBe(['dear-phone', 'cheap-phone'])
        ->and($slugs('category=nope'))->toBe([])
        ->and($slugs('brand=sony'))->toBe(['cheap-phone'])
        ->and($slugs('min_price=500000&max_price=950000'))->toBe(['dear-phone'])
        ->and($slugs('attr[color]=red'))->toBe(['dear-phone'])
        ->and($slugs('attr[color]=red,black&sort=price_asc'))->toBe(['cheap-phone', 'dear-phone'])
        ->and($slugs('on_sale=1'))->toBe(['cheap-phone'])
        ->and($slugs('in_stock=1&category=audio'))->toBe(['speaker'])
        ->and($slugs('in_stock=1'))->toBe(['speaker']);   // the phones have no stock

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
    stockUp(mkProduct(['slug' => 'xm5', 'brand_id' => $this->brand, 'description_en' => 'Great', 'variants' => [
        ['sku' => 'X-B', 'regular_price' => 100000, 'selling_price' => 90000, 'is_default' => true, 'attribute_value_ids' => [$black]],
        ['sku' => 'X-R', 'regular_price' => 100000, 'selling_price' => 100000, 'attribute_value_ids' => [$red], 'is_active' => false],
    ]]), 4);

    DB::flushQueryLog();
    DB::enableQueryLog();
    $res = $this->getJson('/api/v1/products/xm5')->assertOk();
    $detailQueries = count(DB::getQueryLog());
    DB::disableQueryLog();

    expect($detailQueries)->toBeLessThanOrEqual(9)   // 8 + one availability query for all variants
        ->and($res->json('data.brand.slug'))->toBe('sony')
        ->and(array_column($res->json('data.breadcrumb'), 'slug'))->toBe(['electronics', 'phones'])
        ->and($res->json('data.attributes.0.values'))->toHaveCount(2)
        ->and($res->json('data.variants.0.attribute_value_ids'))->toBe([$black])
        ->and($res->json('data.variants.0.availability'))->toBe(['in_stock' => true, 'quantity' => 4])
        ->and($res->json('data.variants.1.availability'))->toBe(['in_stock' => false, 'quantity' => 0])   // inactive, although stocked
        ->and($res->json('data.rating'))->toEqual(['average' => 0, 'count' => 0])
        ->and($res->getContent())->not->toContain('purchase_cost');

    mkProduct(['slug' => 'draft-one', 'status' => 'draft']);
    $this->getJson('/api/v1/products/draft-one')->assertNotFound();
    $this->getJson('/api/v1/products/missing')->assertNotFound();
    $archived = mkProduct(['slug' => 'old-one']);
    $this->patchJson("/api/v1/admin/products/{$archived['id']}", ['status' => 'archived'])->assertOk();
    $this->getJson('/api/v1/products/old-one')->assertNotFound();
});

/*
| Helpers for the public-list tests below. Names are prefixed `pub` to stay clear of mkProduct and ptCreate.
*/

/** Adds a second brand, and a storage attribute (256GB, 512GB), used by the filter and facet tests. */
function pubExtraCatalog(): void
{
    $t = test();
    $t->bose = $t->postJson('/api/v1/admin/brands', ['slug' => 'bose', 'name_en' => 'Bose', 'name_bn' => 'বোস'])->json('data.id');
    $storage = $t->postJson('/api/v1/admin/attributes', ['code' => 'storage', 'name_en' => 'Storage', 'name_bn' => 'স্টোরেজ', 'values' => [
        ['value_en' => '256GB', 'value_bn' => '২৫৬জিবি'],
        ['value_en' => '512GB', 'value_bn' => '৫১২জিবি'],
    ]])->json('data.values');
    $t->gb256 = $storage[0]['id'];
    $t->gb512 = $storage[1]['id'];
}

/** Slugs of GET /products for a query string, in response order. */
function pubSlugs(string $qs): array
{
    return array_column(test()->getJson('/api/v1/products?'.$qs)->assertOk()->json('data'), 'slug');
}

/** Writes the columns that have no admin endpoint yet (rating, sales, featured flags are set through the API). */
function pubStats(array $product, float $rating, int $ratingCount, int $sold): void
{
    DB::table('products')->where('id', $product['id'])->update(['rating_avg' => $rating, 'rating_count' => $ratingCount, 'sold_count' => $sold]);
}

it('filters by brand, single and comma-separated', function () {
    pubExtraCatalog();
    mkProduct(['slug' => 'sony-one', 'brand_id' => $this->brand]);
    mkProduct(['slug' => 'bose-one', 'brand_id' => $this->bose]);
    mkProduct(['slug' => 'no-brand']);

    expect(pubSlugs('brand=sony'))->toBe(['sony-one'])
        ->and(pubSlugs('brand=bose'))->toBe(['bose-one'])
        ->and(pubSlugs('brand=sony,bose&sort=price_asc'))->toBe(['sony-one', 'bose-one'])
        ->and(pubSlugs('brand=sony,bose,unknown'))->toHaveCount(2)
        ->and(pubSlugs('brand=unknown'))->toBe([]);
});

it('filters by price range using overlap, with inclusive bounds in poisha', function () {
    mkProduct(['slug' => 'single-1000', 'variants' => [['sku' => 'PR-A', 'regular_price' => 100000, 'selling_price' => 100000]]]);
    mkProduct(['slug' => 'span-2000-4000', 'variants' => [
        ['sku' => 'PR-B1', 'regular_price' => 200000, 'selling_price' => 200000, 'attribute_value_ids' => [$this->color['values'][0]['id']]],
        ['sku' => 'PR-B2', 'regular_price' => 400000, 'selling_price' => 400000, 'attribute_value_ids' => [$this->color['values'][1]['id']]],
    ]]);
    mkProduct(['slug' => 'single-6000', 'variants' => [['sku' => 'PR-C', 'regular_price' => 600000, 'selling_price' => 600000]]]);

    expect(pubSlugs('sort=price_asc&min_price=150000'))->toBe(['span-2000-4000', 'single-6000'])
        ->and(pubSlugs('sort=price_asc&max_price=300000'))->toBe(['single-1000', 'span-2000-4000'])
        ->and(pubSlugs('sort=price_asc&min_price=150000&max_price=250000'))->toBe(['span-2000-4000'])
        ->and(pubSlugs('sort=price_asc&min_price=400000'))->toBe(['span-2000-4000', 'single-6000'])
        ->and(pubSlugs('min_price=700000'))->toBe([]);
});

it('rejects a non-integer price bound with 422', function () {
    $this->getJson('/api/v1/products?min_price=abc')->assertStatus(422);
});

it('filters on_sale, featured and rating', function () {
    mkProduct(['slug' => 'discounted', 'variants' => [['sku' => 'SF-1', 'regular_price' => 500000, 'selling_price' => 450000]]]);
    mkProduct(['slug' => 'full-price', 'variants' => [['sku' => 'SF-2', 'regular_price' => 500000, 'selling_price' => 500000]]]);
    // Discount only on an inactive variant: not on sale.
    mkProduct(['slug' => 'inactive-sale', 'variants' => [
        ['sku' => 'SF-3', 'regular_price' => 500000, 'selling_price' => 500000, 'attribute_value_ids' => [$this->color['values'][0]['id']]],
        ['sku' => 'SF-4', 'regular_price' => 500000, 'selling_price' => 100000, 'is_active' => false, 'attribute_value_ids' => [$this->color['values'][1]['id']]],
    ]]);
    $featured = mkProduct(['slug' => 'featured-one', 'is_featured' => true]);
    $rated = mkProduct(['slug' => 'rated-high']);
    $mid = mkProduct(['slug' => 'rated-mid']);
    mkProduct(['slug' => 'unrated']);
    pubStats($rated, 4.5, 10, 0);
    pubStats($mid, 3.9, 3, 0);

    // mkProduct's default variant is already discounted (900000 off 1000000), so the others are on sale too.
    $sale = pubSlugs('on_sale=1&sort=price_asc');
    expect($sale)->toContain('discounted', 'featured-one')
        ->and($sale)->not->toContain('full-price')->not->toContain('inactive-sale')
        ->and(pubSlugs('featured=1'))->toBe(['featured-one'])
        ->and(pubSlugs('rating=4&sort=rating'))->toBe(['rated-high'])
        ->and(pubSlugs('rating=3.5&sort=rating'))->toBe(['rated-high', 'rated-mid'])
        ->and(pubSlugs('rating=0&sort=rating'))->toHaveCount(7);
});

it('filters by attribute: single value, OR within an attribute, AND across attributes', function () {
    pubExtraCatalog();
    $black = $this->color['values'][0]['id'];
    $red = $this->color['values'][1]['id'];
    mkProduct(['slug' => 'black-256', 'variants' => [['sku' => 'AT-1', 'regular_price' => 100, 'selling_price' => 100, 'attribute_value_ids' => [$black, $this->gb256]]]]);
    mkProduct(['slug' => 'red-256', 'variants' => [['sku' => 'AT-2', 'regular_price' => 100, 'selling_price' => 100, 'attribute_value_ids' => [$red, $this->gb256]]]]);
    mkProduct(['slug' => 'red-512', 'variants' => [['sku' => 'AT-3', 'regular_price' => 100, 'selling_price' => 100, 'attribute_value_ids' => [$red, $this->gb512]]]]);
    mkProduct(['slug' => 'black-512', 'variants' => [['sku' => 'AT-4', 'regular_price' => 100, 'selling_price' => 100, 'attribute_value_ids' => [$black, $this->gb512]]]]);
    mkProduct(['slug' => 'no-attrs', 'variants' => [['sku' => 'AT-5', 'regular_price' => 100, 'selling_price' => 100]]]);
    // Black only on an inactive variant, Red live: Black must not match.
    mkProduct(['slug' => 'black-inactive', 'variants' => [
        ['sku' => 'AT-6', 'regular_price' => 100, 'selling_price' => 100, 'attribute_value_ids' => [$black, $this->gb256], 'is_active' => false],
        ['sku' => 'AT-7', 'regular_price' => 200, 'selling_price' => 200, 'attribute_value_ids' => [$red, $this->gb512]],
    ]]);

    expect(pubSlugs('attr[color]=Red&sort=price_asc&per_page=50'))->toBe(['red-256', 'red-512', 'black-inactive'])
        ->and(pubSlugs('attr[color]=Black'))->toHaveCount(2)
        ->and(pubSlugs('attr[color]=Black,Red&sort=price_asc'))->toHaveCount(5)
        ->and(pubSlugs('attr[storage]=256GB,512GB&attr[color]=Black'))->toHaveCount(2)
        ->and(pubSlugs('attr[color]=Red&attr[storage]=256GB'))->toBe(['red-256'])
        ->and(pubSlugs('attr[color]=Black,Red&attr[storage]=512GB&sort=price_asc'))->toBe(['red-512', 'black-512', 'black-inactive'])
        ->and(pubSlugs('attr[color]=Gray'))->toBe([]);
});

it('returns an empty list, not a 404, for an unknown category slug', function () {
    mkProduct(['slug' => 'something']);

    $res = $this->getJson('/api/v1/products?category=does-not-exist')->assertOk();

    expect($res->json('data'))->toBe([])
        ->and($res->json('meta.total'))->toBe(0)
        ->and($res->json('facets.categories'))->toBe([])
        ->and($res->json('facets.price'))->toBe(['min' => null, 'max' => null]);
});

it('combines filters with AND', function () {
    pubExtraCatalog();
    $red = $this->color['values'][1]['id'];
    $black = $this->color['values'][0]['id'];
    $onSale = fn (string $slug, int $brand, int $category, int $price, bool $featured = true, $colour = null, int $regular = 1000000) => mkProduct([
        'slug' => $slug, 'brand_id' => $brand, 'category_id' => $category, 'is_featured' => $featured,
        'variants' => [['sku' => strtoupper($slug), 'regular_price' => $regular, 'selling_price' => $price, 'attribute_value_ids' => [$colour ?? $red]]],
    ]);

    $onSale('combo-match-high', $this->brand, $this->phones, 800000);
    $onSale('combo-match-mid', $this->brand, $this->phones, 600000);
    $onSale('combo-not-featured', $this->brand, $this->phones, 700000, featured: false);
    $onSale('combo-other-brand', $this->bose, $this->phones, 700000);
    $onSale('combo-other-category', $this->brand, $this->audio, 700000);
    $onSale('combo-black', $this->brand, $this->phones, 700000, colour: $black);
    $onSale('combo-full-price', $this->brand, $this->phones, 700000, regular: 700000);
    $onSale('combo-too-dear', $this->brand, $this->phones, 1500000, regular: 1500000);

    $qs = 'category=electronics&brand=sony&featured=1&on_sale=1&attr[color]=Red&min_price=500000&max_price=1000000&sort=price_desc';

    expect(pubSlugs($qs))->toBe(['combo-match-high', 'combo-match-mid'])
        ->and(pubSlugs($qs.'&per_page=1&page=2'))->toBe(['combo-match-mid'])
        ->and(pubSlugs($qs.'&max_price=700000'))->toBe(['combo-match-mid'])
        ->and(pubSlugs($qs.'&brand=bose'))->toBe(['combo-other-brand']);
});

it('sorts by price, newest, rating, best selling and the default popular order', function () {
    $s1 = mkProduct(['slug' => 's1', 'variants' => [['sku' => 'SO-1', 'regular_price' => 300000, 'selling_price' => 300000]]]);
    $s2 = mkProduct(['slug' => 's2', 'variants' => [['sku' => 'SO-2', 'regular_price' => 100000, 'selling_price' => 100000]]]);
    $s3 = mkProduct(['slug' => 's3', 'is_featured' => true, 'variants' => [['sku' => 'SO-3', 'regular_price' => 200000, 'selling_price' => 200000]]]);
    pubStats($s1, 5.0, 1, 5);
    pubStats($s2, 4.9, 2, 50);
    pubStats($s3, 4.9, 30, 0);

    expect(pubSlugs('sort=price_asc'))->toBe(['s2', 's3', 's1'])
        ->and(pubSlugs('sort=price_desc'))->toBe(['s1', 's3', 's2'])
        ->and(pubSlugs('sort=newest'))->toBe(['s3', 's2', 's1'])
        ->and(pubSlugs('sort=rating'))->toBe(['s1', 's3', 's2'])
        ->and(pubSlugs('sort=best_selling'))->toBe(['s2', 's1', 's3'])
        ->and(pubSlugs('sort=popular'))->toBe(['s3', 's2', 's1'])
        ->and(pubSlugs(''))->toBe(pubSlugs('sort=popular'));
});

it('rejects an unknown sort with 422', function () {
    $this->getJson('/api/v1/products?sort=cheapest')->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
});

it('pages through a list whose sort keys all tie without repeating or skipping an item', function () {
    foreach (range(1, 7) as $i) {
        mkProduct(['slug' => "tie-{$i}", 'variants' => [['sku' => "TIE-{$i}", 'regular_price' => 100000, 'selling_price' => 100000]]]);
    }

    foreach (['popular', 'price_asc', 'newest'] as $sort) {
        $seen = [];
        foreach ([1, 2, 3] as $page) {
            $seen = [...$seen, ...pubSlugs("sort={$sort}&per_page=3&page={$page}")];
        }

        expect($seen)->toHaveCount(7)->and(array_unique($seen))->toHaveCount(7);
    }
});

it('reports pagination meta and clamps per_page to 100', function () {
    foreach (range(1, 5) as $i) {
        mkProduct(['slug' => "page-{$i}"]);
    }

    $first = $this->getJson('/api/v1/products?per_page=2')->assertOk();
    expect($first->json('meta'))->toBe(['current_page' => 1, 'per_page' => 2, 'total' => 5, 'last_page' => 3])
        ->and($first->json('data'))->toHaveCount(2);

    $last = $this->getJson('/api/v1/products?per_page=2&page=3')->assertOk();
    expect($last->json('meta.current_page'))->toBe(3)->and($last->json('data'))->toHaveCount(1);

    expect($this->getJson('/api/v1/products?per_page=500')->json('meta.per_page'))->toBe(100)
        ->and($this->getJson('/api/v1/products')->json('meta.per_page'))->toBe(20);
});

it('renders the card with every documented field, integer amounts and both languages', function () {
    $product = mkProduct([
        'slug' => 'card-shape', 'brand_id' => $this->brand, 'is_featured' => true,
        'variants' => [['sku' => 'CARD-1', 'regular_price' => 1000000, 'selling_price' => 900000]],
    ]);
    pubStats($product, 4.5, 12, 3);
    stockUp($product);

    $card = $this->getJson('/api/v1/products?brand=sony')->assertOk()->json('data.0');

    expect(array_keys($card))->toEqualCanonicalizing([
        'id', 'slug', 'name_en', 'name_bn', 'brand', 'category', 'image', 'thumbnail_url', 'variant_id',
        'regular_price', 'selling_price', 'max_price', 'discount_percent', 'in_stock', 'is_featured', 'rating', 'flash_sale',
    ])
        ->and($card['brand'])->toEqualCanonicalizing(['slug' => 'sony', 'name_en' => 'Sony', 'name_bn' => 'সনি'])
        ->and($card['category'])->toEqualCanonicalizing(['slug' => 'phones', 'name_en' => 'Phones', 'name_bn' => 'ফোন'])
        ->and($card['image'])->toBeNull()
        ->and($card['thumbnail_url'])->toBeNull()
        ->and($card['regular_price'])->toBe(['amount' => 1000000, 'currency' => 'BDT'])
        ->and($card['selling_price'])->toBe(['amount' => 900000, 'currency' => 'BDT'])
        ->and($card['max_price'])->toBe(['amount' => 900000, 'currency' => 'BDT'])
        ->and($card['discount_percent'])->toBe(10)
        ->and($card['in_stock'])->toBeTrue()
        ->and($card['is_featured'])->toBeTrue()
        ->and($card['rating'])->toBe(['average' => 4.5, 'count' => 12])
        ->and($card['flash_sale'])->toBeNull()
        ->and($card['variant_id'])->toBeInt()
        ->and($card['name_bn'])->not->toBeEmpty();
});

it('prices the card from the cheapest active variant, rounds the discount down and tolerates no brand', function () {
    pubExtraCatalog();
    $black = $this->color['values'][0]['id'];
    $red = $this->color['values'][1]['id'];
    $product = mkProduct(['slug' => 'card-price', 'variants' => [
        ['sku' => 'CP-1', 'regular_price' => 1000000, 'selling_price' => 900000, 'is_default' => true, 'attribute_value_ids' => [$black, $this->gb256]],
        ['sku' => 'CP-2', 'regular_price' => 500000, 'selling_price' => 400000, 'attribute_value_ids' => [$red, $this->gb512]],
        ['sku' => 'CP-3', 'regular_price' => 500000, 'selling_price' => 100, 'is_active' => false, 'attribute_value_ids' => [$black, $this->gb512]],
    ]]);
    $card = collect($this->getJson('/api/v1/products')->json('data'))->firstWhere('slug', 'card-price');

    expect($card['selling_price'])->toBe(['amount' => 400000, 'currency' => 'BDT'])
        ->and($card['regular_price'])->toBe(['amount' => 500000, 'currency' => 'BDT'])
        ->and($card['max_price'])->toBe(['amount' => 900000, 'currency' => 'BDT'])
        ->and($card['discount_percent'])->toBe(20)
        ->and($card['variant_id'])->toBe($product['variants'][1]['id'])
        ->and($card['brand'])->toBeNull();
});

it('rounds the discount down and uses the default variant on a price tie', function () {
    mkProduct(['slug' => 'discount-round', 'variants' => [['sku' => 'DR-1', 'regular_price' => 1000000, 'selling_price' => 333400]]]);
    $tie = mkProduct(['slug' => 'price-tie', 'variants' => [
        ['sku' => 'TI-1', 'regular_price' => 300000, 'selling_price' => 250000, 'attribute_value_ids' => [$this->color['values'][0]['id']]],
        ['sku' => 'TI-2', 'regular_price' => 300000, 'selling_price' => 250000, 'is_default' => true, 'attribute_value_ids' => [$this->color['values'][1]['id']]],
    ]]);

    $list = collect($this->getJson('/api/v1/products')->json('data'));

    expect($list->firstWhere('slug', 'discount-round')['discount_percent'])->toBe(66)
        ->and($list->firstWhere('slug', 'price-tie')['variant_id'])->toBe($tie['variants'][1]['id']);
});

it('counts facets over the whole visible set and ignores each facet\'s own filter', function () {
    pubExtraCatalog();
    $black = $this->color['values'][0]['id'];
    $red = $this->color['values'][1]['id'];
    mkProduct(['slug' => 'f-q1', 'brand_id' => $this->brand, 'category_id' => $this->phones, 'variants' => [['sku' => 'FQ-1', 'regular_price' => 100000, 'selling_price' => 100000, 'attribute_value_ids' => [$black]]]]);
    mkProduct(['slug' => 'f-q2', 'brand_id' => $this->brand, 'category_id' => $this->phones, 'variants' => [['sku' => 'FQ-2', 'regular_price' => 200000, 'selling_price' => 200000, 'attribute_value_ids' => [$red]]]]);
    mkProduct(['slug' => 'f-q3', 'brand_id' => $this->bose, 'category_id' => $this->audio, 'variants' => [['sku' => 'FQ-3', 'regular_price' => 500000, 'selling_price' => 500000, 'attribute_value_ids' => [$red]]]]);
    mkProduct(['slug' => 'f-q4', 'category_id' => $this->phones, 'variants' => [
        ['sku' => 'FQ-4A', 'regular_price' => 50000, 'selling_price' => 50000, 'attribute_value_ids' => [$black]],
        ['sku' => 'FQ-4B', 'regular_price' => 60000, 'selling_price' => 60000, 'attribute_value_ids' => [$red]],
    ]]);

    $facets = fn (string $qs) => $this->getJson("/api/v1/products?{$qs}")->assertOk()->json('facets');
    $brandCounts = fn (array $f) => collect($f['brands'])->mapWithKeys(fn ($b) => [$b['slug'] => $b['count']])->sortKeys()->all();
    $categoryCounts = fn (array $f) => collect($f['categories'])->mapWithKeys(fn ($c) => [$c['slug'] => $c['count']])->sortKeys()->all();
    $colorCounts = fn (array $f) => collect(collect($f['attributes'])->firstWhere('code', 'color')['values'])->mapWithKeys(fn ($v) => [$v['value_en'] => $v['count']])->sortKeys()->all();

    $all = $facets('');
    expect($brandCounts($all))->toBe(['bose' => 1, 'sony' => 2])
        ->and($all['price']['min'])->toBe(['amount' => 50000, 'currency' => 'BDT'])
        ->and($all['price']['max'])->toBe(['amount' => 500000, 'currency' => 'BDT'])
        ->and($colorCounts($all))->toBe(['Black' => 2, 'Red' => 3])
        ->and($categoryCounts($all))->toBe(['audio' => 1, 'electronics' => 3]);

    // Brand facet ignores brand, respects category.
    expect($brandCounts($facets('brand=sony')))->toBe(['bose' => 1, 'sony' => 2])
        ->and($brandCounts($facets('category=phones&brand=sony')))->toBe(['sony' => 2]);

    // Price facet ignores min/max, respects brand.
    $priced = $facets('min_price=150000&brand=sony');
    expect($priced['price']['min'])->toBe(['amount' => 100000, 'currency' => 'BDT'])
        ->and($priced['price']['max'])->toBe(['amount' => 200000, 'currency' => 'BDT']);

    // Attribute facet ignores its own attr filter, respects brand.
    expect($colorCounts($facets('attr[color]=Red')))->toBe(['Black' => 2, 'Red' => 3])
        ->and($colorCounts($facets('attr[color]=Red&brand=sony')))->toBe(['Black' => 1, 'Red' => 1]);

    // Categories are the children of the requested category, counting their subtrees.
    expect($categoryCounts($facets('category=electronics')))->toBe(['phones' => 3])
        ->and($categoryCounts($facets('brand=bose')))->toBe(['audio' => 1]);
});

it('keeps hidden products out of the list and every facet', function () {
    pubExtraCatalog();
    $black = $this->color['values'][0]['id'];
    mkProduct(['slug' => 'visible-sony', 'brand_id' => $this->brand, 'variants' => [['sku' => 'VH-0', 'regular_price' => 100000, 'selling_price' => 100000, 'attribute_value_ids' => [$black]]]]);
    $hiddenVariants = ['brand_id' => $this->bose, 'category_id' => $this->audio];
    mkProduct(['slug' => 'hide-draft', 'status' => 'draft'] + $hiddenVariants + ['variants' => [['sku' => 'VH-1', 'regular_price' => 1, 'selling_price' => 1, 'attribute_value_ids' => [$black]]]]);
    mkProduct(['slug' => 'hide-archived', 'status' => 'archived'] + $hiddenVariants + ['variants' => [['sku' => 'VH-2', 'regular_price' => 1, 'selling_price' => 1, 'attribute_value_ids' => [$black]]]]);
    $deleted = mkProduct(['slug' => 'hide-deleted'] + $hiddenVariants + ['variants' => [['sku' => 'VH-3', 'regular_price' => 1, 'selling_price' => 1, 'attribute_value_ids' => [$black]]]]);
    $this->deleteJson("/api/v1/admin/products/{$deleted['id']}")->assertOk();
    mkProduct(['slug' => 'hide-inactive'] + $hiddenVariants + ['variants' => [['sku' => 'VH-4', 'regular_price' => 1, 'selling_price' => 1, 'is_active' => false, 'attribute_value_ids' => [$black]]]]);

    $res = $this->getJson('/api/v1/products')->assertOk();

    expect(array_column($res->json('data'), 'slug'))->toBe(['visible-sony'])
        ->and($res->json('meta.total'))->toBe(1)
        ->and($res->json('facets.brands'))->toHaveCount(1)
        ->and($res->json('facets.brands.0.slug'))->toBe('sony')
        ->and(array_column($res->json('facets.categories'), 'count', 'slug'))->toBe(['electronics' => 1])
        ->and($res->json('facets.price'))->toBe(['min' => ['amount' => 100000, 'currency' => 'BDT'], 'max' => ['amount' => 100000, 'currency' => 'BDT']])
        ->and($res->json('facets.attributes.0.values.0.count'))->toBe(1);

    foreach (['hide-draft', 'hide-archived', 'hide-deleted', 'hide-inactive'] as $slug) {
        $this->getJson("/api/v1/products/{$slug}")->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');
    }
});

it('returns a detail with breadcrumb, a matrix of used values only, variant availability and no cost', function () {
    pubExtraCatalog();
    $black = $this->color['values'][0]['id'];
    stockUp(mkProduct(['slug' => 'detail-one', 'brand_id' => $this->brand, 'description_en' => 'Good', 'variants' => [
        ['sku' => 'DT-1', 'regular_price' => 100000, 'selling_price' => 90000, 'purchase_cost' => 61234, 'attribute_value_ids' => [$black, $this->gb256], 'is_default' => true],
    ]]), 3);

    $res = $this->getJson('/api/v1/products/detail-one')->assertOk();
    $body = $res->getContent();

    expect(array_column($res->json('data.breadcrumb'), 'slug'))->toBe(['electronics', 'phones'])
        ->and($res->json('data.attributes'))->toHaveCount(2)
        ->and(collect($res->json('data.attributes'))->firstWhere('code', 'color')['values'])->toHaveCount(1)
        ->and(collect($res->json('data.attributes'))->firstWhere('code', 'color')['values'][0]['value_en'])->toBe('Black')
        ->and(collect($res->json('data.attributes'))->firstWhere('code', 'storage')['values'][0]['value_en'])->toBe('256GB')
        ->and($res->json('data.variants.0.attribute_value_ids'))->toBe([$black, $this->gb256])
        ->and($res->json('data.variants.0.availability'))->toBe(['in_stock' => true, 'quantity' => 3])
        ->and($res->json('data.variants.0.discount_percent'))->toBe(10)
        ->and($res->json('data.description_en'))->toBe('Good')
        ->and($body)->not->toContain('purchase_cost')->not->toContain('61234');
});

it('lists an inactive variant with is_active false and out-of-stock availability', function () {
    $black = $this->color['values'][0]['id'];
    $red = $this->color['values'][1]['id'];
    mkProduct(['slug' => 'with-inactive', 'variants' => [
        ['sku' => 'WI-1', 'regular_price' => 100000, 'selling_price' => 100000, 'attribute_value_ids' => [$black]],
        ['sku' => 'WI-2', 'regular_price' => 100000, 'selling_price' => 100000, 'attribute_value_ids' => [$red], 'is_active' => false],
    ]]);

    $variants = $this->getJson('/api/v1/products/with-inactive')->assertOk()->json('data.variants');

    expect($variants)->toHaveCount(2)
        ->and($variants[1]['sku'])->toBe('WI-2')
        ->and($variants[1]['is_active'])->toBeFalse()
        ->and($variants[1]['availability']['in_stock'])->toBeFalse()
        ->and($variants[0]['is_active'])->toBeTrue();
});

it('marks the first gallery image as primary and keeps per-variant images', function () {
    $black = $this->color['values'][0]['id'];
    $red = $this->color['values'][1]['id'];
    $product = mkProduct(['slug' => 'gallery', 'variants' => [
        ['sku' => 'GL-1', 'regular_price' => 100000, 'selling_price' => 100000, 'attribute_value_ids' => [$black]],
        ['sku' => 'GL-2', 'regular_price' => 100000, 'selling_price' => 100000, 'attribute_value_ids' => [$red]],
    ]]);
    $red1 = $product['variants'][1]['id'];
    ProductImage::forceCreate(['product_id' => $product['id'], 'variant_id' => $red1, 'path' => 'product/red.jpg', 'sort_order' => 1]);
    ProductImage::forceCreate(['product_id' => $product['id'], 'variant_id' => null, 'path' => 'product/main.jpg', 'sort_order' => 0]);
    ProductImage::forceCreate(['product_id' => $product['id'], 'variant_id' => $product['variants'][0]['id'], 'path' => 'product/black.jpg', 'sort_order' => 2]);

    $gallery = $this->getJson('/api/v1/products/gallery')->assertOk()->json('data.images');

    expect(array_column($gallery, 'path'))->toBe(['product/main.jpg', 'product/red.jpg', 'product/black.jpg'])
        ->and(array_column($gallery, 'is_primary'))->toBe([true, false, false])
        ->and($gallery[0]['variant_id'])->toBeNull()
        ->and($gallery[1]['variant_id'])->toBe($red1);
});

it('hides a product from the detail when it is a draft, archived, deleted, or has only inactive variants', function () {
    $draft = mkProduct(['slug' => 'gone-draft', 'status' => 'draft']);
    $deleted = mkProduct(['slug' => 'gone-deleted']);
    $this->deleteJson("/api/v1/admin/products/{$deleted['id']}")->assertOk();
    mkProduct(['slug' => 'gone-inactive', 'variants' => [['sku' => 'GI-1', 'regular_price' => 1, 'selling_price' => 1, 'is_active' => false]]]);

    foreach (['gone-draft', 'gone-deleted', 'gone-inactive', 'unknown-slug'] as $slug) {
        $this->getJson("/api/v1/products/{$slug}")->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');
    }
});

it('never leaks purchase_cost in the list or the detail (raw body)', function () {
    mkProduct(['slug' => 'leak-check', 'variants' => [['sku' => 'LC-1', 'regular_price' => 100000, 'selling_price' => 90000, 'purchase_cost' => 987654]]]);

    expect($this->getJson('/api/v1/products')->getContent())->not->toContain('purchase_cost')->not->toContain('987654')
        ->and($this->getJson('/api/v1/products/leak-check')->getContent())->not->toContain('purchase_cost')->not->toContain('987654');
});
