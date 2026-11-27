<?php

namespace App\Modules\Cms\Enums;

/** What a home section shows. Product sections take `config.limit`; the others are described per case. */
enum HomeSectionType: string
{
    case Featured = 'featured';
    case NewArrivals = 'new_arrivals';
    case BestSelling = 'best_selling';
    /** `config.category_id`: the category and its subcategories. */
    case CategoryProducts = 'category_products';
    /** `config.product_ids`: hand-picked, shown in this order. */
    case ManualProducts = 'manual_products';
    /** `config.category_ids`: a grid of category tiles. */
    case CategoryGrid = 'category_grid';

    public function showsProducts(): bool
    {
        return $this !== self::CategoryGrid;
    }
}
