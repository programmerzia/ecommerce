<?php

use App\Modules\Catalog\Database\Seeders\HouseVendorSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
| CAT-07: product search (`q` on GET /products and GET /products/search/suggest). Runs on the Scout
| `database` engine over products.search_text with a real MySQL FULLTEXT index; no external service.
*/

beforeEach(function () {
    $this->seed(HouseVendorSeeder::class);
    actingAsStaff('product-manager');

    $this->phones = $this->postJson('/api/v1/admin/categories', ['slug' => 'phones', 'name_en' => 'Mobile Phones', 'name_bn' => 'মোবাইল ফোন'])->json('data.id');
    $this->audio = $this->postJson('/api/v1/admin/categories', ['slug' => 'audio', 'name_en' => 'Audio', 'name_bn' => 'অডিও'])->json('data.id');
    $this->tvs = $this->postJson('/api/v1/admin/categories', ['slug' => 'televisions', 'name_en' => 'Televisions', 'name_bn' => 'টেলিভিশন'])->json('data.id');
    $this->samsung = $this->postJson('/api/v1/admin/brands', ['slug' => 'samsung', 'name_en' => 'Samsung', 'name_bn' => 'স্যামসাং'])->json('data.id');
    $this->sony = $this->postJson('/api/v1/admin/brands', ['slug' => 'sony', 'name_en' => 'Sony', 'name_bn' => 'সনি'])->json('data.id');
    $this->n = 0;
});

function searchable(array $over = []): array
{
    $n = ++test()->n;
    $data = array_replace([
        'slug' => "item-{$n}", 'name_en' => "Item {$n}", 'name_bn' => "আইটেম {$n}", 'category_id' => test()->phones, 'status' => 'active',
        'variants' => [['sku' => "ITM-{$n}", 'regular_price' => 100000, 'selling_price' => 100000]],
    ], $over);

    return test()->postJson('/api/v1/admin/products', $data)->assertCreated()->json('data');
}

function found(string $q, string $extra = ''): array
{
    return array_column(test()->getJson('/api/v1/products?q='.urlencode($q).$extra)->assertOk()->json('data'), 'slug');
}

it('finds products by English name, in any word order', function () {
    searchable(['slug' => 'galaxy', 'name_en' => 'Samsung Galaxy S24 Ultra']);
    searchable(['slug' => 'other', 'name_en' => 'Plain Kettle']);

    expect(found('galaxy'))->toBe(['galaxy'])
        ->and(found('ultra galaxy'))->toBe(['galaxy'])
        ->and(found('GALAXY s24'))->toBe(['galaxy'])
        ->and(found('refrigerator'))->toBe([]);
});

it('finds products by Bangla name', function () {
    searchable(['slug' => 'galaxy', 'name_en' => 'Samsung Galaxy S24', 'name_bn' => 'স্যামসাং গ্যালাক্সি এস২৪']);
    searchable(['slug' => 'headphone', 'name_en' => 'Sony Headphone', 'name_bn' => 'সনি হেডফোন']);

    expect(found('গ্যালাক্সি'))->toBe(['galaxy'])
        ->and(found('হেডফোন'))->toBe(['headphone'])
        ->and(found('স্যামসাং গ্যালাক্সি'))->toBe(['galaxy'])
        ->and(found('হেড'))->toBe(['headphone']);   // Bangla prefix
});

it('finds products by SKU, including punctuation and a partial SKU', function () {
    searchable(['slug' => 'xm5', 'variants' => [['sku' => 'WH-1000XM5-BLK', 'regular_price' => 100, 'selling_price' => 100]]]);
    searchable(['slug' => 'phone', 'variants' => [['sku' => 'SM-S921B', 'regular_price' => 100, 'selling_price' => 100]]]);

    expect(found('WH-1000XM5-BLK'))->toBe(['xm5'])
        ->and(found('wh-1000xm5'))->toBe(['xm5'])->and(found('1000xm5'))->toBe(['xm5'])
        ->and(found('SM-S921B'))->toBe(['phone'])
        ->and(found('s921'))->toBe(['phone']);
});

it('finds products by brand name and category name, in both languages', function () {
    searchable(['slug' => 'by-brand', 'name_en' => 'Plain Thing', 'name_bn' => 'সাধারণ জিনিস', 'brand_id' => $this->sony, 'category_id' => $this->audio]);
    searchable(['slug' => 'unrelated', 'name_en' => 'Other Thing', 'name_bn' => 'অন্য জিনিস', 'category_id' => $this->phones]);

    expect(found('sony'))->toBe(['by-brand'])
        ->and(found('সনি'))->toBe(['by-brand'])
        ->and(found('audio'))->toBe(['by-brand'])
        ->and(found('অডিও'))->toBe(['by-brand'])
        ->and(found('mobile phones'))->toBe(['unrelated']);
});

it('matches prefixes and short words', function () {
    searchable(['slug' => 'galaxy', 'name_en' => 'Galaxy S24', 'brand_id' => $this->samsung]);
    searchable(['slug' => 'tv', 'name_en' => 'Smart TV 43 inch', 'category_id' => $this->tvs]);

    expect(found('sam'))->toBe(['galaxy'])
        ->and(found('Samsu'))->toBe(['galaxy'])
        ->and(found('স্যাম'))->toBe(['galaxy'])
        ->and(found('tv'))->toBe(['tv'])          // 2 characters: not in the FULLTEXT index, found by the LIKE fallback
        ->and(found('smart tv'))->toBe(['tv'])
        ->and(found('tele'))->toBe(['tv']);       // category name
});

it('treats operators and quotes in the query as plain text', function () {
    searchable(['slug' => 'galaxy', 'name_en' => 'Samsung Galaxy']);

    foreach (['+galaxy', '-galaxy', '"galaxy', 'galaxy*', '(galaxy)', '@galaxy', '<galaxy>', '~galaxy', "gal'axy%", '%', '_'] as $q) {
        $this->getJson('/api/v1/products?q='.urlencode($q))->assertOk();
    }
    expect(found('+galaxy*'))->toBe(['galaxy'])->and(found('%'))->toBe([])->and(found('---'))->toBe([]);
});

it('never returns draft, archived, deleted or unsellable products', function () {
    searchable(['slug' => 'live', 'name_en' => 'Zebra Live']);
    searchable(['slug' => 'draft', 'name_en' => 'Zebra Draft', 'status' => 'draft']);
    searchable(['slug' => 'archived', 'name_en' => 'Zebra Archived', 'status' => 'archived']);
    searchable(['slug' => 'no-variant', 'name_en' => 'Zebra Inactive', 'variants' => [['sku' => 'ZEB-9', 'regular_price' => 100, 'selling_price' => 100, 'is_active' => false]]]);
    $gone = searchable(['slug' => 'gone', 'name_en' => 'Zebra Gone']);
    $this->deleteJson("/api/v1/admin/products/{$gone['id']}")->assertOk();

    expect(found('zebra'))->toBe(['live'])
        ->and(found('zeb-9'))->toBe([]);

    $this->getJson('/api/v1/products/search/suggest?q=zebra')->assertOk()
        ->assertJsonCount(1, 'data.products')->assertJsonPath('data.products.0.slug', 'live');
});

it('composes with category filter, price sort, pagination and facets', function () {
    searchable(['slug' => 'phone-dear', 'name_en' => 'Nova Phone Pro', 'category_id' => $this->phones, 'brand_id' => $this->samsung, 'variants' => [['sku' => 'N-1', 'regular_price' => 900000, 'selling_price' => 900000]]]);
    searchable(['slug' => 'phone-cheap', 'name_en' => 'Nova Phone Lite', 'category_id' => $this->phones, 'variants' => [['sku' => 'N-2', 'regular_price' => 300000, 'selling_price' => 300000]]]);
    searchable(['slug' => 'speaker', 'name_en' => 'Nova Speaker', 'category_id' => $this->audio, 'variants' => [['sku' => 'N-3', 'regular_price' => 500000, 'selling_price' => 500000]]]);
    searchable(['slug' => 'kettle', 'name_en' => 'Plain Kettle', 'category_id' => $this->phones]);

    expect(found('nova', '&sort=price_asc'))->toBe(['phone-cheap', 'speaker', 'phone-dear'])
        ->and(found('nova', '&sort=price_desc'))->toBe(['phone-dear', 'speaker', 'phone-cheap'])
        ->and(found('nova', '&category=phones&sort=price_asc'))->toBe(['phone-cheap', 'phone-dear'])
        ->and(found('nova', '&brand=samsung'))->toBe(['phone-dear'])
        ->and(found('nova', '&min_price=400000&max_price=600000'))->toBe(['speaker']);

    $page = $this->getJson('/api/v1/products?q=nova&sort=price_asc&per_page=2&page=2')->assertOk();
    expect(array_column($page->json('data'), 'slug'))->toBe(['phone-dear'])->and($page->json('meta.total'))->toBe(3);

    $facets = $this->getJson('/api/v1/products?q=nova')->json('facets');
    expect($facets['brands'])->toHaveCount(1)->and($facets['brands'][0]['slug'])->toBe('samsung')
        ->and($facets['price']['min']['amount'])->toBe(300000)->and($facets['price']['max']['amount'])->toBe(900000)
        ->and(array_sum(array_column($facets['categories'], 'count')))->toBe(3);
});

it('ranks by relevance when no sort is given and keeps an explicit sort otherwise', function () {
    searchable(['slug' => 'weak', 'name_en' => 'Kettle', 'name_bn' => 'কেটলি', 'brand_id' => $this->sony, 'is_featured' => true]);
    searchable(['slug' => 'strong', 'name_en' => 'Sony Sony Headphone Sony', 'name_bn' => 'সনি হেডফোন', 'brand_id' => $this->sony]);

    expect(found('sony'))->toBe(['strong', 'weak'])         // more occurrences first, although `weak` is featured
        ->and(found('sony', '&sort=popular'))->toBe(['weak', 'strong']);
});

it('uses the FULLTEXT index, not LIKE, for committed data, in a fixed number of queries', function () {
    // InnoDB FULLTEXT only sees committed rows, and every other test runs inside RefreshDatabase's open
    // transaction (where search silently falls back to LIKE). This one commits, then restores the empty database.
    searchable(['slug' => 'galaxy', 'name_en' => 'Samsung Galaxy S24', 'name_bn' => 'স্যামসাং গ্যালাক্সি এস২৪', 'brand_id' => $this->samsung, 'variants' => [['sku' => 'SM-S921B', 'regular_price' => 100, 'selling_price' => 100]]]);
    searchable(['slug' => 'xm5', 'name_en' => 'Sony Headphone', 'name_bn' => 'সনি হেডফোন', 'brand_id' => $this->sony, 'category_id' => $this->audio, 'variants' => [['sku' => 'WH-1000XM5-BLK', 'regular_price' => 100, 'selling_price' => 100]]]);
    searchable(['slug' => 'tv', 'name_en' => 'Smart TV 43 inch']);
    foreach (range(1, 12) as $i) {
        searchable(['name_en' => "Gadget {$i}"]);
    }

    DB::commit();
    try {
        $run = function (string $q, string $extra = '') {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $slugs = found($q, $extra);
            $sql = array_column(DB::getQueryLog(), 'query');
            DB::disableQueryLog();

            return [$slugs, $sql, count($sql)];
        };

        // English, Bangla, prefix ("sam" -> Samsung), Bangla prefix, SKU phrase, brand, category: all through MATCH.
        foreach ([['galaxy', 'galaxy'], ['গ্যালাক্সি', 'galaxy'], ['sam', 'galaxy'], ['স্যাম', 'galaxy'], ['হেডফোন', 'xm5'], ['wh-1000xm5-blk', 'xm5'],
            ['SM-S921B', 'galaxy'], ['sony', 'xm5'], ['audio', 'xm5'], ['অডিও', 'xm5'], ['samsung galaxy', 'galaxy']] as [$q, $slug]) {
            [$slugs, $sql] = $run($q);
            expect($slugs)->toBe([$slug], "q={$q}")
                ->and(collect($sql)->contains(fn ($s) => str_contains($s, 'against')))->toBeTrue("q={$q} used MATCH")
                ->and(collect($sql)->contains(fn ($s) => str_contains($s, 'search_text` like')))->toBeFalse("q={$q} needed no LIKE fallback");
        }

        // A 2-character word is not in the FULLTEXT index (min token size 3): the LIKE fallback finds it.
        [$slugs, $sql] = $run('tv');
        expect($slugs)->toBe(['tv'])->and(collect($sql)->contains(fn ($s) => str_contains($s, 'search_text` like')))->toBeTrue();

        // One search statement on top of the same list without `q`; nothing per product, whatever the page size or filters.
        // One search statement, then the list's own fixed set of queries (count, page, 3 eager loads, 4 facets and
        // the filter lookups): nothing per product, whatever the page size or filters.
        foreach (['', '&per_page=3', '&per_page=12&sort=price_asc', '&category=phones&min_price=1&brand=samsung'] as $extra) {
            [, $sql, $total] = $run('gadget', $extra);
            expect(collect($sql)->filter(fn ($s) => str_contains($s, 'against'))->count())->toBe(1, "extra={$extra}")
                ->and($total)->toBeLessThanOrEqual(15, "extra={$extra}");
        }
        expect($run('gadget')[2])->toBe($run('gadget', '&per_page=2')[2]);
    } finally {
        Schema::disableForeignKeyConstraints();
        foreach (Schema::getTableListing(schemaQualified: false) as $table) {
            if ($table !== 'migrations') {
                DB::table($table)->truncate();
            }
        }
        Schema::enableForeignKeyConstraints();
    }
});

it('returns suggestions: products with both names, slug, thumbnail and price, plus categories', function () {
    searchable(['slug' => 'galaxy', 'name_en' => 'Samsung Galaxy S24', 'name_bn' => 'স্যামসাং গ্যালাক্সি', 'variants' => [['sku' => 'G-1', 'regular_price' => 12000000, 'selling_price' => 11000000]]]);

    $res = $this->getJson('/api/v1/products/search/suggest?q=gal')->assertOk()
        ->assertJsonStructure(['data' => ['products' => [['id', 'slug', 'name_en', 'name_bn', 'thumbnail_url', 'selling_price', 'max_price']], 'categories']]);
    expect($res->json('data.products.0.slug'))->toBe('galaxy')
        ->and($res->json('data.products.0.name_bn'))->toBe('স্যামসাং গ্যালাক্সি')
        ->and($res->json('data.products.0.selling_price'))->toBe(['amount' => 11000000, 'currency' => 'BDT'])
        ->and($res->getContent())->not->toContain('purchase_cost');

    $cat = $this->getJson('/api/v1/products/search/suggest?q=televi')->assertOk();
    expect(array_column($cat->json('data.categories'), 'slug'))->toBe(['televisions'])->and($cat->json('data.products'))->toBe([]);
    expect(array_column($this->getJson('/api/v1/products/search/suggest?q='.urlencode('ফোন'))->json('data.categories'), 'slug'))->toBe(['phones']);
});

it('caps suggestions at 8 products and 4 categories', function () {
    foreach (range(1, 10) as $i) {
        searchable(['name_en' => "Widget {$i}"]);
    }
    foreach (range(1, 6) as $i) {
        $this->postJson('/api/v1/admin/categories', ['slug' => "widgets-{$i}", 'name_en' => "Widgets {$i}", 'name_bn' => "উইজেট {$i}"])->assertCreated();
    }

    $res = $this->getJson('/api/v1/products/search/suggest?q=widget')->assertOk();
    expect($res->json('data.products'))->toHaveCount(8)->and($res->json('data.categories'))->toHaveCount(4);
});

it('requires at least 2 characters to suggest and throttles the endpoint', function () {
    $this->getJson('/api/v1/products/search/suggest')->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
    $this->getJson('/api/v1/products/search/suggest?q=a')->assertStatus(422);
    $this->getJson('/api/v1/products/search/suggest?q=ab')->assertOk();

    $route = collect(app('router')->getRoutes()->getRoutes())->first(fn ($r) => $r->uri() === 'api/v1/products/search/suggest');
    expect($route->gatherMiddleware())->toContain('throttle:60,1');
});

it('refreshes the search text when a product is renamed or its SKU changes', function () {
    $p = searchable(['slug' => 'kettle', 'name_en' => 'Old Kettle', 'name_bn' => 'পুরনো কেটলি']);

    $this->patchJson("/api/v1/admin/products/{$p['id']}", ['name_en' => 'Brand Toaster', 'name_bn' => 'নতুন টোস্টার'])->assertOk();
    expect(found('toaster'))->toBe(['kettle'])->and(found('টোস্টার'))->toBe(['kettle'])
        ->and(found('old'))->toBe([])->and(found('পুরনো'))->toBe([]);

    $variantId = $p['variants'][0]['id'];
    $this->patchJson("/api/v1/admin/products/{$p['id']}", ['variants' => [['id' => $variantId, 'sku' => 'NEW-SKU-77']]])->assertOk();
    expect(found('new-sku-77'))->toBe(['kettle'])->and(found('ITM-1'))->toBe([]);

    $this->patchJson("/api/v1/admin/products/{$p['id']}", ['brand_id' => $this->sony, 'category_id' => $this->audio])->assertOk();
    expect(found('sony'))->toBe(['kettle'])->and(found('audio'))->toBe(['kettle'])->and(found('mobile'))->toBe([]);

    $this->patchJson("/api/v1/admin/products/{$p['id']}", ['status' => 'draft'])->assertOk();
    expect(found('toaster'))->toBe([]);
});

it('refreshes the search text of its products when a brand or category is renamed', function () {
    searchable(['slug' => 'a', 'brand_id' => $this->sony, 'category_id' => $this->audio]);
    searchable(['slug' => 'b', 'category_id' => $this->phones, 'brand_id' => $this->samsung]);

    $this->patchJson("/api/v1/admin/brands/{$this->sony}", ['name_en' => 'Bravia', 'name_bn' => 'ব্রাভিয়া'])->assertOk();
    $this->patchJson("/api/v1/admin/categories/{$this->audio}", ['name_en' => 'Sound Systems', 'name_bn' => 'সাউন্ড সিস্টেম'])->assertOk();

    expect(found('bravia'))->toBe(['a'])->and(found('ব্রাভিয়া'))->toBe(['a'])
        ->and(found('sony'))->toBe([])
        ->and(found('sound systems'))->toBe(['a'])->and(found('audio'))->toBe([])
        ->and(found('samsung'))->toBe(['b']);
});

it('rebuilds everything with catalog:search-reindex', function () {
    searchable(['slug' => 'a', 'name_en' => 'Reindexed Thing']);
    DB::table('products')->update(['search_text' => null]);
    expect(found('reindexed'))->toBe([]);

    $this->artisan('catalog:search-reindex')->assertSuccessful();

    expect(found('reindexed'))->toBe(['a']);
});
