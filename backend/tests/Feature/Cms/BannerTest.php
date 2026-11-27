<?php

require_once __DIR__.'/CmsHelpers.php';

use App\Modules\Cms\Models\Banner;
use App\Platform\Media\Upload;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

describe('create and read', function () {
    it('creates a banner, claims its image and audits it', function () {
        actingAsStaff('admin');
        $path = cmsUploadBanner();

        $data = $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path]))
            ->assertCreated()->json('data');

        expect($data)->toMatchArray(['placement' => 'hero', 'title_en' => 'Eid sale', 'link_url' => '/products', 'is_active' => true, 'state' => 'live', 'image_mobile_url' => null])
            ->and($data['image_desktop_url'])->toContain($path)
            ->and(Upload::where('path', $path)->value('attached_at'))->not->toBeNull()
            ->and(DB::table('audit_logs')->where('action', 'banner.created')->count())->toBe(1);
    });

    it('lists with placement and state filters, and shows one', function () {
        actingAsStaff('admin');
        $path = cmsUploadBanner();
        $live = $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path]))->json('data.id');
        $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path, 'placement' => 'promo', 'title_en' => 'Later', 'starts_at' => now()->addDay()->toIso8601String()]));
        $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path, 'title_en' => 'Old', 'starts_at' => now()->subDays(3)->toIso8601String(), 'ends_at' => now()->subDay()->toIso8601String()]));
        $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path, 'title_en' => 'Off', 'is_active' => false]));

        $this->getJson('/api/v1/admin/banners')->assertOk()->assertJsonPath('meta.total', 4);
        $this->getJson('/api/v1/admin/banners?state=live')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.id', $live);
        $this->getJson('/api/v1/admin/banners?state=scheduled')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.title_en', 'Later');
        $this->getJson('/api/v1/admin/banners?state=expired')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.title_en', 'Old');
        $this->getJson('/api/v1/admin/banners?state=inactive')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.title_en', 'Off');
        $this->getJson('/api/v1/admin/banners?placement=promo')->assertJsonPath('meta.total', 1);
        $this->getJson("/api/v1/admin/banners/{$live}")->assertOk()->assertJsonPath('data.title_en', 'Eid sale');
    });
});

describe('validation', function () {
    it('refuses missing fields', function () {
        actingAsStaff('admin');

        $this->postJson('/api/v1/admin/banners', [])->assertStatus(422)->assertJsonValidationErrors(['placement', 'title_en', 'title_bn', 'image_desktop_path']);
    });

    it('refuses an image path that is not an uploaded banner image', function () {
        actingAsStaff('admin');
        cmsUploadBanner();

        $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => 'product/2026/11/not-ours.jpg']))
            ->assertStatus(422)->assertJsonValidationErrors(['image_desktop_path']);
    });

    it('refuses unsafe or off-site links', function (string $link) {
        actingAsStaff('admin');
        $path = cmsUploadBanner();

        $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path, 'link_url' => $link]))
            ->assertStatus(422)->assertJsonValidationErrors(['link_url']);
    })->with(['javascript:alert(1)', '//evil.example/x', 'http://plain.example', 'ftp://x.example', 'products']);

    it('accepts an https link and a site path', function (string $link) {
        actingAsStaff('admin');
        $path = cmsUploadBanner();

        $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path, 'link_url' => $link]))->assertCreated();
    })->with(['https://example.com/offer', '/products?sort=newest']);

    it('refuses an end before the start, on create and on update', function () {
        actingAsStaff('admin');
        $path = cmsUploadBanner();

        $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path, 'starts_at' => '2026-12-10T00:00:00+06:00', 'ends_at' => '2026-12-01T00:00:00+06:00']))
            ->assertStatus(422)->assertJsonValidationErrors(['ends_at']);

        $id = $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path, 'starts_at' => '2026-12-10T00:00:00+06:00']))->json('data.id');
        $this->patchJson("/api/v1/admin/banners/{$id}", ['ends_at' => '2026-12-01T00:00:00+06:00'])->assertStatus(422)->assertJsonValidationErrors(['ends_at']);
    });
});

describe('update and delete', function () {
    it('updates fields, audits, and removes an image it no longer uses', function () {
        actingAsStaff('admin');
        $first = cmsUploadBanner('one.jpg');
        $id = $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $first]))->json('data.id');
        $second = $this->postJson('/api/v1/admin/uploads', ['file' => UploadedFile::fake()->image('two.jpg', 800, 300), 'purpose' => 'banner'])->json('data.path');

        $this->patchJson("/api/v1/admin/banners/{$id}", ['title_en' => 'Renamed', 'image_desktop_path' => $second, 'is_active' => false])
            ->assertOk()->assertJsonPath('data.title_en', 'Renamed')->assertJsonPath('data.state', 'inactive');

        Storage::disk('media')->assertMissing($first);
        Storage::disk('media')->assertExists($second);
        expect(DB::table('audit_logs')->where('action', 'banner.updated')->count())->toBe(1);
    });

    it('deletes a banner with its image and audits it', function () {
        actingAsStaff('admin');
        $path = cmsUploadBanner();
        $id = $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path]))->json('data.id');

        $this->deleteJson("/api/v1/admin/banners/{$id}")->assertOk();

        expect(Banner::count())->toBe(0)->and(DB::table('audit_logs')->where('action', 'banner.deleted')->count())->toBe(1);
        Storage::disk('media')->assertMissing($path);
        $this->getJson("/api/v1/admin/banners/{$id}")->assertNotFound();
    });
});

describe('permission', function () {
    it('refuses staff without cms.manage and anonymous callers', function () {
        actingAsStaff('product-manager');

        $this->getJson('/api/v1/admin/banners')->assertForbidden();
        $this->postJson('/api/v1/admin/banners', [])->assertForbidden();
        $this->patchJson('/api/v1/admin/banners/1', [])->assertStatus(404);   // no such row: binding comes first
    });

    it('refuses show and delete of an existing banner without the permission', function () {
        actingAsStaff('admin');
        $path = cmsUploadBanner();
        $id = $this->postJson('/api/v1/admin/banners', cmsBannerBody(['image_desktop_path' => $path]))->json('data.id');

        actingAsStaff('customer-support');
        $this->getJson("/api/v1/admin/banners/{$id}")->assertForbidden();
        $this->deleteJson("/api/v1/admin/banners/{$id}")->assertForbidden();
        $this->patchJson("/api/v1/admin/banners/{$id}", ['title_en' => 'x'])->assertForbidden();
        expect(Banner::count())->toBe(1);
    });

    it('needs a staff token', function () {
        $this->getJson('/api/v1/admin/banners')->assertUnauthorized();
    });
});
