<?php

namespace App\Modules\Catalog\Enums;

/** products.status. Only `active` products are visible to customers (CAT-05/06). */
enum ProductStatus: string
{
    case Draft = 'draft';
    case Active = 'active';
    case Archived = 'archived';
}
