<?php

namespace App\Modules\Catalog\Support;

use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Models\Product;
use Illuminate\Database\Eloquent\Builder;

/**
 * The only place that talks to Laravel Scout (CAT-07, ADR-020). Callers get product ids, best match
 * first, and combine them with their own SQL filters. Moving to Meilisearch or Typesense is
 * `SCOUT_DRIVER` plus `php artisan catalog:search-reindex`; nothing that calls ids() changes.
 *
 * The `database` engine (the default) searches `products.search_text` with MySQL FULLTEXT, default
 * parser, in boolean mode, because that is what was measured to work (see docs/ARD.md ADR-020):
 *  - every word becomes a required prefix term, so "sam" finds Samsung and word order is free;
 *  - words with punctuation (SKUs like WH-1000XM5) become a phrase;
 *  - the default parser only indexes tokens of 3+ characters and drops stop words ("tv", "the"), so a
 *    search that finds nothing is retried as LIKE %word% per word. It is a scan, but it only runs on misses.
 * ngram was rejected: it treats "am" as a stop word, so the query "sam" returned nothing.
 */
final class ProductSearch
{
    /** Ids kept per query. A broader match than this is a query worth narrowing. */
    public const LIMIT = 500;

    private const MAX_WORDS = 6;

    /**
     * @return list<int> product ids of public products matching $term, best match first
     */
    public static function ids(string $term, int $limit = self::LIMIT): array
    {
        $term = trim($term);
        if ($term === '') {
            return [];
        }

        if (config('scout.driver') !== 'database') {
            return self::scoutIds($term, $limit);
        }

        $boolean = self::booleanQuery($term);
        $ids = $boolean === null ? [] : self::scoutIds($boolean, $limit, relevance: true);

        return $ids !== [] ? $ids : self::likeIds($term, $limit);
    }

    /** @return list<int> */
    private static function scoutIds(string $query, int $limit, bool $relevance = false): array
    {
        return Product::search($query)
            ->take($limit)
            ->query(function (Builder $q) use ($query, $relevance) {
                // Only the database engine runs this callback on its own query; external engines already
                // hold public products only (Product::shouldBeSearchable) and ListProductsRequest re-checks.
                $q->where('products.status', ProductStatus::Active)->whereNotNull('products.min_price');
                if ($relevance) {
                    $q->orderByRaw('match(products.search_text) against (? in boolean mode) desc', [$query]);
                }
            })
            ->keys()
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    /** @return list<int> */
    private static function likeIds(string $term, int $limit): array
    {
        $words = self::words($term);
        if ($words === []) {
            return [];
        }

        $q = Product::query()
            ->where('products.status', ProductStatus::Active)->whereNotNull('products.min_price');
        foreach ($words as $word) {
            $q->where('products.search_text', 'like', '%'.addcslashes($word, '\\%_').'%');
        }

        return $q->orderByDesc('products.id')->limit($limit)->pluck('products.id')->map(fn ($id) => (int) $id)->all();
    }

    /** `+sam* +"wh-1000xm5"`: operators removed from user text, so it can never break the query. Null when no usable word. */
    private static function booleanQuery(string $term): ?string
    {
        $parts = array_map(
            fn (string $w) => preg_match('/^[\p{L}\p{M}\p{N}]+$/u', $w) ? "+{$w}*" : '+"'.$w.'"',
            self::words($term),
        );

        return $parts === [] ? null : implode(' ', $parts);
    }

    /** @return list<string> */
    private static function words(string $term): array
    {
        $term = preg_replace('/[+<>()~*"@\\\\]+/u', ' ', $term) ?? '';
        $words = preg_split('/\s+/u', trim($term), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $words = array_map(fn ($w) => trim($w, "-.'"), $words);

        return array_slice(array_values(array_filter($words, fn ($w) => $w !== '')), 0, self::MAX_WORDS);
    }
}
