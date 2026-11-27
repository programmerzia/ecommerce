<?php

use App\Modules\Cms\Database\Seeders\CmsPagesSeeder;
use App\Modules\Cms\Models\Page;
use App\Platform\Support\HtmlSanitizer;
use Illuminate\Support\Facades\DB;

function cmsPageBody(array $overrides = []): array
{
    return array_replace([
        'slug' => 'size-guide', 'title_en' => 'Size guide', 'title_bn' => 'সাইজ গাইড',
        'body_en' => '<h2>Sizes</h2><p>Measure twice.</p>', 'body_bn' => '<p>দুইবার মাপুন।</p>', 'is_published' => true,
    ], $overrides);
}

describe('public', function () {
    it('serves a published page in both languages', function () {
        $this->seed(CmsPagesSeeder::class);

        $this->getJson('/api/v1/pages/privacy')->assertOk()
            ->assertJsonPath('data.slug', 'privacy')
            ->assertJsonPath('data.title_en', 'Privacy policy')
            ->assertJsonPath('data.title_bn', 'গোপনীয়তা নীতি')
            ->assertJsonStructure(['data' => ['slug', 'title_en', 'title_bn', 'body_en', 'body_bn', 'meta_title', 'meta_description', 'updated_at']])
            ->assertJsonMissingPath('data.is_published');
    });

    it('answers 404 for an unknown slug and for a page that is not published', function () {
        $this->seed(CmsPagesSeeder::class);
        Page::where('slug', 'terms')->update(['is_published' => false]);

        $this->getJson('/api/v1/pages/nope')->assertNotFound()->assertJsonPath('code', 'NOT_FOUND');
        $this->getJson('/api/v1/pages/terms')->assertNotFound();
    });

    it('lists the published pages without bodies', function () {
        $this->seed(CmsPagesSeeder::class);
        Page::where('slug', 'terms')->update(['is_published' => false]);

        $response = $this->getJson('/api/v1/pages')->assertOk();

        expect(array_column($response->json('data'), 'slug'))->toBe(['about', 'contact', 'privacy', 'return-policy', 'delivery-policy', 'faq'])
            ->and($response->json('data.0'))->not->toHaveKey('body_en');
    });
});

describe('seeder', function () {
    it('seeds the seven pages once and never overwrites an edit', function () {
        $this->seed(CmsPagesSeeder::class);
        Page::where('slug', 'about')->update(['title_en' => 'Our story']);
        $this->seed(CmsPagesSeeder::class);

        expect(Page::count())->toBe(7)
            ->and(Page::where('slug', 'about')->value('title_en'))->toBe('Our story')
            ->and(Page::pluck('slug')->all())->toEqualCanonicalizing(['about', 'contact', 'privacy', 'terms', 'return-policy', 'delivery-policy', 'faq'])
            ->and(Page::where('body_bn', '')->orWhere('body_en', '')->count())->toBe(0);
    });
});

describe('admin', function () {
    it('creates a page, sanitising both bodies, and audits it', function () {
        actingAsStaff('admin');

        $data = $this->postJson('/api/v1/admin/pages', cmsPageBody([
            'body_en' => '<p onclick="steal()">Hi</p><script>alert(1)</script><a href="javascript:alert(1)">x</a><img src="x" onerror="alert(1)">',
            'body_bn' => '<iframe src="https://evil.example"></iframe><p>নিরাপদ</p>',
        ]))->assertCreated()->json('data');

        expect($data['body_en'])->not->toContain('script')->not->toContain('onclick')->not->toContain('javascript:')->not->toContain('onerror')
            ->and($data['body_en'])->toContain('Hi')
            ->and($data['body_bn'])->not->toContain('iframe')->toContain('নিরাপদ')
            ->and(Page::first()->body_en)->toBe($data['body_en'])    // what is stored is what was cleaned
            ->and(DB::table('audit_logs')->where('action', 'page.created')->count())->toBe(1);
    });

    it('keeps headings, lists, safe links and https images', function () {
        $clean = HtmlSanitizer::clean('<h2>T</h2><ul><li>a</li></ul><a href="https://example.com/x">l</a> <a href="/about">m</a> <a href="mailto:a@b.co">e</a><img src="https://cdn.example/i.jpg" alt="i"><strong>b</strong>');

        expect($clean)->toContain('<h2>T</h2>')->toContain('<li>a</li>')->toContain('href="https://example.com/x"')->toContain('href="/about"')
            ->toContain('mailto:a&#64;b.co')->toContain('src="https://cdn.example/i.jpg"')->toContain('<strong>b</strong>')->toContain('noopener');
    });

    it('drops script, style, forms, event handlers and javascript or data URLs', function () {
        $clean = HtmlSanitizer::clean('<style>*{}</style><form action="/x"><input></form><svg onload="x()"></svg><a href="data:text/html;base64,AAA">d</a><a href="JaVaScRiPt:alert(1)">j</a><img src="http://insecure.example/i.jpg"><p style="x">k</p>');

        expect($clean)->not->toContain('<style')->not->toContain('<form')->not->toContain('<input')->not->toContain('<svg')
            ->not->toContain('data:')->not->toContain('javascript')->not->toContain('onload')->not->toContain('http://insecure');
    });

    it('lists with filters, shows one, and updates without touching the slug', function () {
        actingAsStaff('admin');
        $this->seed(CmsPagesSeeder::class);
        Page::where('slug', 'faq')->update(['is_published' => false]);
        $id = Page::where('slug', 'about')->value('id');

        $this->getJson('/api/v1/admin/pages')->assertOk()->assertJsonPath('meta.total', 7);
        $this->getJson('/api/v1/admin/pages?is_published=0')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.slug', 'faq');
        $this->getJson('/api/v1/admin/pages?q=privacy')->assertJsonPath('meta.total', 1);
        $this->getJson("/api/v1/admin/pages/{$id}")->assertOk()->assertJsonPath('data.slug', 'about');

        $this->patchJson("/api/v1/admin/pages/{$id}", ['slug' => 'changed', 'title_en' => 'Our story', 'body_en' => '<p>New</p><script>x</script>'])
            ->assertOk()->assertJsonPath('data.slug', 'about')->assertJsonPath('data.title_en', 'Our story')->assertJsonPath('data.body_en', '<p>New</p>');

        $audit = DB::table('audit_logs')->where('action', 'page.updated')->first();
        expect(json_decode($audit->new_values, true)['body_changed'])->toBeTrue();
    });

    it('publishes and unpublishes a page', function () {
        actingAsStaff('admin');
        $id = $this->postJson('/api/v1/admin/pages', cmsPageBody(['is_published' => false]))->json('data.id');

        $this->getJson('/api/v1/pages/size-guide')->assertNotFound();
        $this->patchJson("/api/v1/admin/pages/{$id}", ['is_published' => true])->assertOk();
        $this->getJson('/api/v1/pages/size-guide')->assertOk();
    });

    it('deletes a page and audits it', function () {
        actingAsStaff('admin');
        $id = $this->postJson('/api/v1/admin/pages', cmsPageBody())->json('data.id');

        $this->deleteJson("/api/v1/admin/pages/{$id}")->assertOk();

        expect(Page::count())->toBe(0)->and(DB::table('audit_logs')->where('action', 'page.deleted')->count())->toBe(1);
    });

    it('validates a new page', function () {
        actingAsStaff('admin');
        $this->postJson('/api/v1/admin/pages', cmsPageBody());

        $this->postJson('/api/v1/admin/pages', [])->assertStatus(422)->assertJsonValidationErrors(['slug', 'title_en', 'title_bn', 'body_en', 'body_bn']);
        $this->postJson('/api/v1/admin/pages', cmsPageBody())->assertStatus(422)->assertJsonValidationErrors(['slug']);
        $this->postJson('/api/v1/admin/pages', cmsPageBody(['slug' => 'Bad Slug!']))->assertStatus(422)->assertJsonValidationErrors(['slug']);
    });

    it('refuses staff without cms.manage', function () {
        actingAsStaff('admin');
        $id = $this->postJson('/api/v1/admin/pages', cmsPageBody())->json('data.id');

        actingAsStaff('inventory-manager');
        $this->getJson('/api/v1/admin/pages')->assertForbidden();
        $this->getJson("/api/v1/admin/pages/{$id}")->assertForbidden();
        $this->postJson('/api/v1/admin/pages', cmsPageBody(['slug' => 'x']))->assertForbidden();
        $this->patchJson("/api/v1/admin/pages/{$id}", ['title_en' => 'x'])->assertForbidden();
        $this->deleteJson("/api/v1/admin/pages/{$id}")->assertForbidden();
        expect(Page::count())->toBe(1);
    });
});
