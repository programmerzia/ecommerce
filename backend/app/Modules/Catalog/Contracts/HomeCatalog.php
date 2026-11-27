<?php

namespace App\Modules\Catalog\Contracts;

/**
 * PUBLIC CONTRACT of the Catalog module for the home page (Cms, CMS-01): which products and categories a home
 * section shows. Product cards themselves come from ProductCatalog::publicCards.
 */
interface HomeCatalog
{
    public const SOURCE_FEATURED = 'featured';

    public const SOURCE_NEW = 'new';

    public const SOURCE_BEST_SELLING = 'best_selling';

    public const SOURCE_CATEGORY = 'category';

    /**
     * Ids of visible products (active, with an active variant) for a home section, in display order, at most
     * `$limit` (callers ask for a few more than they show: a product can drop out between this and the cards).
     * `featured` = flagged featured, `new` = newest published, `best_selling` = most sold, `category` = listed in
     * the category or any of its subcategories (`$categoryId` required; an inactive or unknown category gives none).
     *
     * @return list<int>
     */
    public function productIdsFor(string $source, int $limit, ?int $categoryId = null): array;

    /**
     * Active categories among `$ids` (hidden when the category or an ancestor is inactive), in the order of `$ids`,
     * each `{ id, slug, name_en, name_bn, image_url }`.
     *
     * @param  list<int>  $ids
     * @return list<array<string, mixed>>
     */
    public function categoryCards(array $ids): array;

    /**
     * The active top-level categories in their configured order, at most `$limit`, same shape as categoryCards.
     *
     * @return list<array<string, mixed>>
     */
    public function topCategoryCards(int $limit): array;
}
