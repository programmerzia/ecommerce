<?php

require_once __DIR__.'/CmsHelpers.php';

use App\Modules\Cms\Models\HomeSection;
use App\Modules\Cms\Queries\HomeFeed;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Creates a section through the admin API as an admin and returns the response data. */
function cmsSection(array $overrides = []): array
{
    return test()->postJson('/api/v1/admin/home-sections', array_replace(
        ['type' => 'featured', 'title_en' => 'Featured', 'title_bn' => 'বাছাই', 'sort_order' => 1],
        $overrides,
    ))->assertCreated()->json('data');
}

/** Two active products (slugs a and b); returns [productIdA, productIdB, categoryId]. */
function cmsProducts(): array
{
    $a = stockedVariants([5], 'alpha');
    $b = stockedVariants([5], 'bravo');

    $productOf = fn (int $variant) => (int) DB::table('product_variants')->where('id', $variant)->value('product_id');

    return [$productOf($a[0]), $productOf($b[0]), (int) DB::table('categories')->value('id')];
}

describe('GET /home', function () {
    it('answers an empty but complete shape when nothing is configured', function () {
        $this->getJson('/api/v1/home')->assertOk()
            ->assertJsonPath('data.banners', ['hero' => [], 'promo' => [], 'strip' => []])
            ->assertJsonPath('data.sections', [])
            ->assertJsonPath('data.featured_categories', []);
    });

    it('returns live banners by placement in sort order, hiding scheduled, expired and inactive ones', function () {
        actingAsStaff('admin');
        $path = cmsUploadBanner();
        $post = fn (array $o) => $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path] + $o))->assertCreated();
        $post(['title_en' => 'Second', 'sort_order' => 2]);
        $post(['title_en' => 'First', 'sort_order' => 1]);
        $post(['title_en' => 'Promo', 'placement' => 'promo']);
        $post(['title_en' => 'Future', 'starts_at' => now()->addDay()->toIso8601String()]);
        $post(['title_en' => 'Past', 'ends_at' => now()->subMinute()->toIso8601String(), 'starts_at' => now()->subDay()->toIso8601String()]);
        $post(['title_en' => 'Off', 'is_active' => false]);

        $data = $this->getJson('/api/v1/home')->assertOk()->json('data');

        expect(array_column($data['banners']['hero'], 'title_en'))->toBe(['First', 'Second'])
            ->and(array_column($data['banners']['promo'], 'title_en'))->toBe(['Promo'])
            ->and($data['banners']['hero'][0])->toHaveKeys(['id', 'title_bn', 'image_desktop_url', 'image_mobile_url', 'link_url', 'cta_label_en'])
            ->and($data['banners']['hero'][0])->not->toHaveKeys(['is_active', 'starts_at', 'state']);
    });

    it('shows product sections with the public product cards, in order, and category grids', function () {
        [$a, $b, $category] = cmsProducts();
        DB::table('products')->where('id', $a)->update(['is_featured' => true, 'sold_count' => 3]);
        DB::table('products')->where('id', $b)->update(['sold_count' => 9]);
        actingAsStaff('admin');
        cmsSection(['type' => 'featured', 'title_en' => 'Featured', 'sort_order' => 2]);
        cmsSection(['type' => 'best_selling', 'title_en' => 'Best', 'sort_order' => 1, 'config' => ['limit' => 1]]);
        cmsSection(['type' => 'new_arrivals', 'title_en' => 'New', 'sort_order' => 3]);
        cmsSection(['type' => 'category_products', 'title_en' => 'In category', 'sort_order' => 4, 'config' => ['category_id' => $category]]);
        cmsSection(['type' => 'manual_products', 'title_en' => 'Picked', 'sort_order' => 5, 'config' => ['product_ids' => [$b, $a]]]);
        cmsSection(['type' => 'category_grid', 'title_en' => 'Shop by category', 'sort_order' => 6, 'config' => ['category_ids' => [$category]]]);

        $sections = $this->getJson('/api/v1/home')->assertOk()->json('data.sections');
        $byTitle = collect($sections)->keyBy('title_en');

        expect(array_column($sections, 'title_en'))->toBe(['Best', 'Featured', 'New', 'In category', 'Picked', 'Shop by category'])
            ->and(array_column($byTitle['Best']['products'], 'id'))->toBe([$b])           // limit 1, most sold
            ->and(array_column($byTitle['Featured']['products'], 'id'))->toBe([$a])
            ->and(array_column($byTitle['Picked']['products'], 'id'))->toBe([$b, $a])     // hand-picked order kept
            ->and($byTitle['In category']['products'])->toHaveCount(2)
            ->and($byTitle['Best']['products'][0])->toHaveKeys(['slug', 'name_en', 'name_bn', 'regular_price', 'thumbnail_url', 'in_stock'])
            ->and($byTitle['Shop by category']['categories'][0])->toHaveKeys(['id', 'slug', 'name_en', 'name_bn', 'image_url'])
            ->and($byTitle['Shop by category'])->not->toHaveKey('products');
    });

    it('leaves out a section with nothing to show and hides products that are not on sale', function () {
        [$a] = cmsProducts();
        actingAsStaff('admin');
        cmsSection(['type' => 'featured', 'title_en' => 'Nothing featured']);                              // no featured product
        cmsSection(['type' => 'manual_products', 'title_en' => 'Picked', 'config' => ['product_ids' => [$a]], 'sort_order' => 2]);
        DB::table('products')->where('id', $a)->update(['status' => 'draft']);
        Cache::flush();

        $this->getJson('/api/v1/home')->assertOk()->assertJsonPath('data.sections', []);
    });

    it('lists the active top-level categories as featured categories', function () {
        cmsProducts();   // creates the "stock-test" category
        $this->getJson('/api/v1/home')->assertOk()
            ->assertJsonPath('data.featured_categories.0.slug', 'stock-test');

        DB::table('categories')->update(['is_active' => false]);
        Cache::flush();
        $this->getJson('/api/v1/home')->assertJsonPath('data.featured_categories', []);
    });

    it('serves the cached response until an admin changes a banner or section', function () {
        actingAsStaff('admin');
        $path = cmsUploadBanner();
        $id = $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path]))->json('data.id');

        $this->getJson('/api/v1/home')->assertJsonPath('data.banners.hero.0.title_en', 'Eid sale');
        expect(Cache::has(HomeFeed::CACHE_KEY))->toBeTrue();

        DB::table('banners')->where('id', $id)->update(['title_en' => 'Changed behind the cache']);   // not through the admin API
        $this->getJson('/api/v1/home')->assertJsonPath('data.banners.hero.0.title_en', 'Eid sale');

        $this->patchJson("/api/v1/admin/banners/{$id}", ['title_en' => 'Fresh'])->assertOk();
        expect(Cache::has(HomeFeed::CACHE_KEY))->toBeFalse();
        $this->getJson('/api/v1/home')->assertJsonPath('data.banners.hero.0.title_en', 'Fresh');

        $this->deleteJson("/api/v1/admin/banners/{$id}");
        $this->getJson('/api/v1/home')->assertJsonPath('data.banners.hero', []);

        cmsProducts();
        $sectionId = cmsSection(['type' => 'new_arrivals'])['id'];
        $this->getJson('/api/v1/home')->assertJsonCount(1, 'data.sections');
        $this->patchJson("/api/v1/admin/home-sections/{$sectionId}", ['is_active' => false])->assertOk();
        $this->getJson('/api/v1/home')->assertJsonCount(0, 'data.sections');
    });

    it('expires the cache when the next scheduled banner starts', function () {
        actingAsStaff('admin');
        $path = cmsUploadBanner();
        $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path, 'title_en' => 'Soon', 'starts_at' => now()->addSeconds(30)->toIso8601String()]))->assertCreated();

        $this->getJson('/api/v1/home')->assertJsonPath('data.banners.hero', []);

        $this->travel(31)->seconds();
        $this->getJson('/api/v1/home')->assertJsonPath('data.banners.hero.0.title_en', 'Soon');
    });

    it('is public and loads with a small fixed number of queries however many sections exist', function () {
        [$a, $b] = cmsProducts();
        actingAsStaff('admin');
        foreach (range(1, 4) as $i) {
            cmsSection(['type' => 'manual_products', 'title_en' => "S{$i}", 'sort_order' => $i, 'config' => ['product_ids' => [$a, $b]]]);
        }
        Cache::flush();

        $queries = 0;
        DB::listen(function () use (&$queries) {
            $queries++;
        });
        $this->getJson('/api/v1/home')->assertOk()->assertJsonCount(4, 'data.sections');

        expect($queries)->toBeLessThan(25);
    });
});

describe('admin home sections', function () {
    it('creates, shows, lists, updates and deletes a section, with audit rows', function () {
        [, , $category] = cmsProducts();
        actingAsStaff('admin');

        $created = cmsSection(['type' => 'category_products', 'config' => ['category_id' => $category, 'limit' => 6, 'junk' => 'dropped']]);
        expect($created['config'])->toEqual(['category_id' => $category, 'limit' => 6])
            ->and($created['state'])->toBe('live');

        $this->getJson("/api/v1/admin/home-sections/{$created['id']}")->assertOk()->assertJsonPath('data.title_en', 'Featured');
        $this->getJson('/api/v1/admin/home-sections?type=category_products')->assertJsonPath('meta.total', 1);
        $this->getJson('/api/v1/admin/home-sections?type=featured')->assertJsonPath('meta.total', 0);

        $this->patchJson("/api/v1/admin/home-sections/{$created['id']}", ['sort_order' => 9, 'starts_at' => now()->addDay()->toIso8601String()])
            ->assertOk()->assertJsonPath('data.sort_order', 9)->assertJsonPath('data.state', 'scheduled')->assertJsonPath('data.config.limit', 6);

        // switching type rebuilds the config
        $this->patchJson("/api/v1/admin/home-sections/{$created['id']}", ['type' => 'featured', 'config' => ['limit' => 3]])
            ->assertOk()->assertJsonPath('data.config', ['limit' => 3]);

        $this->deleteJson("/api/v1/admin/home-sections/{$created['id']}")->assertOk();
        expect(HomeSection::count())->toBe(0)
            ->and(DB::table('audit_logs')->whereIn('action', ['home_section.created', 'home_section.updated', 'home_section.deleted'])->count())->toBe(4);
    });

    it('defaults the limit of a product section to 8', function () {
        actingAsStaff('admin');

        expect(cmsSection(['type' => 'new_arrivals'])['config'])->toBe(['limit' => 8]);
    });

    it('validates the config of each type', function () {
        [$a, , $category] = cmsProducts();
        actingAsStaff('admin');
        $post = fn (array $o) => $this->postJson('/api/v1/admin/home-sections', array_replace(['type' => 'featured', 'title_en' => 'T', 'title_bn' => 'টি'], $o));

        $post(['type' => 'nope'])->assertStatus(422)->assertJsonValidationErrors(['type']);
        $post(['title_en' => null])->assertStatus(422)->assertJsonValidationErrors(['title_en']);
        $post(['config' => ['limit' => 0]])->assertStatus(422)->assertJsonValidationErrors(['config.limit']);
        $post(['config' => ['limit' => 99]])->assertStatus(422)->assertJsonValidationErrors(['config.limit']);
        $post(['type' => 'category_products'])->assertStatus(422)->assertJsonValidationErrors(['config.category_id']);
        $post(['type' => 'category_products', 'config' => ['category_id' => 99999]])->assertStatus(422)->assertJsonValidationErrors(['config.category_id']);
        $post(['type' => 'manual_products', 'config' => ['product_ids' => []]])->assertStatus(422)->assertJsonValidationErrors(['config.product_ids']);
        $post(['type' => 'manual_products', 'config' => ['product_ids' => [$a, 99999]]])->assertStatus(422)->assertJsonValidationErrors(['config.product_ids']);
        $post(['type' => 'category_grid', 'config' => ['category_ids' => [$category, 99999]]])->assertStatus(422)->assertJsonValidationErrors(['config.category_ids']);
        $post(['starts_at' => '2026-12-10', 'ends_at' => '2026-12-01'])->assertStatus(422)->assertJsonValidationErrors(['ends_at']);
    });

    it('refuses staff without cms.manage', function () {
        actingAsStaff('order-manager');

        $this->getJson('/api/v1/admin/home-sections')->assertForbidden();
        $this->postJson('/api/v1/admin/home-sections', [])->assertForbidden();
    });
});
