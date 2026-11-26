<?php

namespace App\Modules\Catalog\Contracts;

/** Why a variant cannot be bought right now. Machine-readable: callers map it to their own error code. */
enum NotSellableReason: string
{
    case ProductDeleted = 'product_deleted';
    case ProductNotActive = 'product_not_active';
    case VariantInactive = 'variant_inactive';
}
