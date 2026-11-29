<?php

require_once __DIR__.'/CmsHelpers.php';

use App\Modules\Cms\Actions\BuildSitemap;
use App\Modules\Cms\Models\Page;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/* CMS-03 (reduced): GET /sitemap, plus sort on the banner and page lists. */

describe('sitemap', function () {
    it('lists the slugs and last change of everything public', function () {
        stockedVariants([5], 'live-shirt');
        $draft = stockedVariants([5], 'draft-shirt');
        DB::table('products')->where('slug', 'draft-shirt')->update(['status' => 'draft']);
        DB::table('brands')->insert(['slug' => 'acme', 'name_en' => 'Acme', 'name_bn' => 'একমি', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('brands')->insert(['slug' => 'hidden-brand', 'name_en' => 'H', 'name_bn' => 'এইচ', 'is_active' => false, 'created_at' => now(), 'updated_at' => now()]);
        Page::query()->create(['slug' => 'about', 'title_en' => 'About', 'title_bn' => 'সম্পর্কে', 'body_en' => '<p>x</p>', 'body_bn' => '<p>ক</p>', 'is_published' => true]);
        Page::query()->create(['slug' => 'secret', 'title_en' => 'S', 'title_bn' => 'গোপন', 'body_en' => '<p>x</p>', 'body_bn' => '<p>ক</p>', 'is_published' => false]);
        auth()->forgetGuards();

        $res = $this->getJson('/api/v1/sitemap')->assertOk();   // public: no sign-in

        expect(array_column($res->json('data.products'), 'slug'))->toBe(['live-shirt'])
            ->and(array_column($res->json('data.categories'), 'slug'))->toBe(['stock-test'])
            ->and(array_column($res->json('data.brands'), 'slug'))->toBe(['acme'])
            ->and(array_column($res->json('data.pages'), 'slug'))->toBe(['about'])
            ->and($res->json('data.products.0'))->toHaveKeys(['slug', 'updated_at'])
            ->and(strtotime($res->json('data.products.0.updated_at')))->toBeGreaterThan(0)
            ->and($res->json('data.generated_at'))->not->toBeNull();
    });

    it('caches plain arrays for a while', function () {
        stockedVariants([5], 'first');
        auth()->forgetGuards();
        $this->getJson('/api/v1/sitemap')->assertOk();
        expect(Cache::get(BuildSitemap::CACHE_KEY))->toBeArray();

        DB::table('products')->where('slug', 'first')->update(['status' => 'draft']);
        expect(array_column($this->getJson('/api/v1/sitemap')->json('data.products'), 'slug'))->toBe(['first']);   // still the cached copy
        Cache::forget(BuildSitemap::CACHE_KEY);
        expect($this->getJson('/api/v1/sitemap')->json('data.products'))->toBe([]);
    });
});

describe('sort on the CMS lists', function () {
    it('sorts pages and banners by a whitelisted column', function () {
        actingAsStaff('admin');
        $this->postJson('/api/v1/admin/pages', ['slug' => 'zebra', 'title_en' => 'Zebra', 'title_bn' => 'জেব্রা', 'body_en' => '<p>z</p>', 'body_bn' => '<p>জ</p>', 'is_published' => true])->assertCreated();
        $this->postJson('/api/v1/admin/pages', ['slug' => 'apple', 'title_en' => 'Apple', 'title_bn' => 'আপেল', 'body_en' => '<p>a</p>', 'body_bn' => '<p>আ</p>', 'is_published' => true])->assertCreated();
        $slugs = fn (string $qs) => array_column($this->getJson('/api/v1/admin/pages'.$qs)->assertOk()->json('data'), 'slug');

        expect($slugs('?sort=slug'))->toBe(['apple', 'zebra'])->and($slugs('?sort=-slug'))->toBe(['zebra', 'apple'])->and($slugs(''))->toBe(['zebra', 'apple']);
        $this->getJson('/api/v1/admin/pages?sort=body_en')->assertStatus(422)->assertJsonValidationErrors('sort', 'errors');

        $path = cmsUploadBanner();
        $this->postJson('/api/v1/admin/banners', cmsBannerBody(['title_en' => 'Bravo', 'image_desktop_path' => $path]))->assertCreated();
        $this->postJson('/api/v1/admin/banners', cmsBannerBody(['title_en' => 'Alpha', 'image_desktop_path' => $path]))->assertCreated();
        $titles = fn (string $qs) => array_column($this->getJson('/api/v1/admin/banners'.$qs)->assertOk()->json('data'), 'title_en');

        expect($titles('?sort=title_en'))->toBe(['Alpha', 'Bravo'])->and($titles('?sort=-title_en'))->toBe(['Bravo', 'Alpha']);
        $this->getJson('/api/v1/admin/banners?sort=link_url')->assertStatus(422);
        $this->getJson('/api/v1/admin/banners?sort=slug')->assertStatus(422);   // a page column, not a banner one
    });
});
