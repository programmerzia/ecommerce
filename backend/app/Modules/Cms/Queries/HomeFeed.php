<?php

namespace App\Modules\Cms\Queries;

use App\Modules\Catalog\Contracts\HomeCatalog;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Cms\Actions\HomeSectionConfig;
use App\Modules\Cms\Enums\BannerPlacement;
use App\Modules\Cms\Enums\HomeSectionType;
use App\Modules\Cms\Models\Banner;
use App\Modules\Cms\Models\HomeSection;
use App\Platform\Media\Media;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

/**
 * `GET /home` (CMS-01): everything the home page needs in one array, cached. Owns the cache key: every admin write
 * to a banner or section calls forget(). The cache also expires when the next banner or section starts or ends
 * (at most TTL_SECONDS), so scheduling takes effect on time, and so product changes show up within five minutes.
 */
final class HomeFeed
{
    public const CACHE_KEY = 'cms:home';

    public const TTL_SECONDS = 300;

    public const FEATURED_CATEGORIES = 8;

    /** @return array<string, mixed> */
    public static function get(): array
    {
        $cached = Cache::get(self::CACHE_KEY);
        if ($cached !== null) {
            return $cached;
        }

        // Plain arrays only: the cache refuses to unserialize objects such as Money.
        $feed = json_decode(json_encode(self::build(), JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);
        Cache::put(self::CACHE_KEY, $feed, self::ttl());

        return $feed;
    }

    public static function forget(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /** @return array<string, mixed> */
    private static function build(): array
    {
        $home = app(HomeCatalog::class);

        $banners = array_fill_keys(array_map(fn (BannerPlacement $p) => $p->value, BannerPlacement::cases()), []);
        foreach (Banner::query()->live()->orderBy('sort_order')->orderBy('id')->get() as $banner) {
            $banners[$banner->placement->value][] = self::bannerCard($banner);
        }

        $sections = HomeSection::query()->live()->orderBy('sort_order')->orderBy('id')->get();

        // Pick the product ids of every product section first, then load all their cards in one call.
        $picks = [];
        foreach ($sections as $section) {
            if ($section->type->showsProducts()) {
                $picks[$section->id] = self::productIds($home, $section);
            }
        }
        $cards = $picks === [] ? [] : app(ProductCatalog::class)->publicCards(array_values(array_unique(array_merge(...array_values($picks)))));

        $out = [];
        foreach ($sections as $section) {
            $entry = ['id' => $section->id, 'type' => $section->type->value, 'title_en' => $section->title_en, 'title_bn' => $section->title_bn];

            if ($section->type === HomeSectionType::CategoryGrid) {
                $entry['categories'] = $home->categoryCards($section->config['category_ids'] ?? []);
                $content = $entry['categories'];
            } else {
                $limit = $section->type === HomeSectionType::ManualProducts
                    ? self::MAX_MANUAL
                    : (int) ($section->config['limit'] ?? HomeSectionConfig::DEFAULT_LIMIT);
                $entry['products'] = collect($picks[$section->id])->map(fn (int $id) => $cards[$id] ?? null)->filter()->take($limit)->values()->all();
                $content = $entry['products'];
            }

            if ($content !== []) {   // a section with nothing to show (all hidden, out of catalogue) is left out
                $out[] = $entry;
            }
        }

        return [
            'banners' => $banners,
            'sections' => $out,
            'featured_categories' => $home->topCategoryCards(self::FEATURED_CATEGORIES),
        ];
    }

    private const MAX_MANUAL = 24;

    /** @return list<int> */
    private static function productIds(HomeCatalog $home, HomeSection $section): array
    {
        $config = $section->config ?? [];
        if ($section->type === HomeSectionType::ManualProducts) {
            return array_map('intval', $config['product_ids'] ?? []);
        }

        $limit = (int) ($config['limit'] ?? HomeSectionConfig::DEFAULT_LIMIT);
        $ask = $limit + 4;   // a few spare: a product can drop out between the id pick and the card

        return match ($section->type) {
            HomeSectionType::Featured => $home->productIdsFor(HomeCatalog::SOURCE_FEATURED, $ask),
            HomeSectionType::NewArrivals => $home->productIdsFor(HomeCatalog::SOURCE_NEW, $ask),
            HomeSectionType::BestSelling => $home->productIdsFor(HomeCatalog::SOURCE_BEST_SELLING, $ask),
            HomeSectionType::CategoryProducts => $home->productIdsFor(HomeCatalog::SOURCE_CATEGORY, $ask, (int) ($config['category_id'] ?? 0)),
            default => [],
        };
    }

    /** @return array<string, mixed> */
    private static function bannerCard(Banner $banner): array
    {
        return [
            'id' => $banner->id,
            'title_en' => $banner->title_en,
            'title_bn' => $banner->title_bn,
            'subtitle_en' => $banner->subtitle_en,
            'subtitle_bn' => $banner->subtitle_bn,
            'cta_label_en' => $banner->cta_label_en,
            'cta_label_bn' => $banner->cta_label_bn,
            'image_desktop_url' => Media::url($banner->image_desktop_path),
            'image_mobile_url' => Media::url($banner->image_mobile_path),
            'link_url' => $banner->link_url,
        ];
    }

    /** Seconds the built feed may live: until the next schedule boundary, capped at TTL_SECONDS. */
    private static function ttl(): int
    {
        $now = now();
        /** @var Collection<int, mixed> $boundaries */
        $boundaries = collect();
        foreach ([Banner::class, HomeSection::class] as $model) {
            $boundaries->push($model::query()->where('is_active', true)->where('starts_at', '>', $now)->min('starts_at'));
            $boundaries->push($model::query()->where('is_active', true)->where('ends_at', '>', $now)->min('ends_at'));
        }

        $next = $boundaries->filter()->map(fn ($at) => $now->diffInSeconds($at, true))->min();

        return (int) max(1, min(self::TTL_SECONDS, ceil($next ?? self::TTL_SECONDS)));
    }
}
