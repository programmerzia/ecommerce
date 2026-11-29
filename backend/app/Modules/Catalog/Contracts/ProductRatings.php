<?php

namespace App\Modules\Catalog\Contracts;

/**
 * PUBLIC CONTRACT of the Catalog module for product reviews (Engagement, ENG-01): find a product, show its name next
 * to a review, and store the rating summary Engagement computed from the approved reviews.
 */
interface ProductRatings
{
    /** Id of the active (on sale) product with this slug, null when unknown, draft, archived or deleted. */
    public function activeProductIdBySlug(string $slug): ?int;

    /**
     * Slug and names of products (any status, deleted ones included), keyed by product id. One query.
     *
     * @param  list<int>  $productIds
     * @return array<int, array{slug: string, name_en: string, name_bn: string}>
     */
    public function summaries(array $productIds): array;

    /**
     * Writes `rating_avg` and `rating_count` of the product. `$average` is a decimal string with two places ("4.50").
     * Call it inside the transaction that changed the reviews.
     */
    public function updateRating(int $productId, string $average, int $count): void;
}
