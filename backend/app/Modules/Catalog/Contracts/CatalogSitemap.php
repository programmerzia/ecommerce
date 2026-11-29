<?php

namespace App\Modules\Catalog\Contracts;

/** PUBLIC CONTRACT of the Catalog module for the public sitemap (Cms, CMS-03): what a search engine may crawl. */
interface CatalogSitemap
{
    /**
     * Slugs and last change of everything public: active products, active categories, active brands. Plain arrays
     * (the caller caches them), ISO 8601 `updated_at`, oldest id first.
     *
     * @return array{products: list<array{slug: string, updated_at: string}>, categories: list<array{slug: string, updated_at: string}>, brands: list<array{slug: string, updated_at: string}>}
     */
    public function entries(): array;
}
