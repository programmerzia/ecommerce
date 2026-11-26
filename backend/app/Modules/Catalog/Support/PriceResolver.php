<?php

namespace App\Modules\Catalog\Support;

use App\Modules\Catalog\Models\ProductVariant;
use App\Platform\Money\Money;

/**
 * The one place that answers "what does this variant cost right now". Today that is the selling
 * price; flash sales (PRM-04) will return the sale price here, so Catalog, Cart and Checkout agree.
 */
class PriceResolver
{
    public function effectivePrice(ProductVariant $variant): Money
    {
        return $variant->selling_price;
    }
}
