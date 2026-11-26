<?php

namespace App\Modules\Catalog\Events;

/**
 * A product variant was created (ProductWriter, inside the product's write transaction).
 * Dispatched synchronously and NOT after commit, so a listener's writes (Inventory creates the
 * variant's stock counter row) join the same transaction and roll back with it.
 */
final readonly class VariantCreated
{
    public function __construct(
        public int $variantId,
        public int $productId,
    ) {}
}
