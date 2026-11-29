<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Catalog\Contracts\CatalogSitemap;
use App\Modules\Cms\Models\Page;
use Illuminate\Support\Facades\Cache;

/**
 * CMS-03 (reduced): the data a sitemap is built from, not the XML. Slugs and `updated_at` of every public product,
 * category, brand and published page, cached for ten minutes as plain arrays.
 */
class BuildSitemap
{
    public const CACHE_KEY = 'cms.sitemap';

    public const TTL_SECONDS = 600;

    public function __construct(private CatalogSitemap $catalog) {}

    /** @return array{products: list<array<string, string>>, categories: list<array<string, string>>, brands: list<array<string, string>>, pages: list<array<string, string>>, generated_at: string} */
    public function handle(): array
    {
        return Cache::remember(self::CACHE_KEY, self::TTL_SECONDS, fn () => $this->catalog->entries() + [
            'pages' => Page::query()->where('is_published', true)->orderBy('id')->get(['slug', 'updated_at'])
                ->map(fn (Page $p) => ['slug' => $p->slug, 'updated_at' => $p->updated_at->toIso8601String()])->values()->all(),
            'generated_at' => now()->toIso8601String(),
        ]);
    }
}
