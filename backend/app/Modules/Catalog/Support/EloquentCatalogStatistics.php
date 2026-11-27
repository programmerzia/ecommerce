<?php

namespace App\Modules\Catalog\Support;

use App\Modules\Catalog\Contracts\CatalogStatistics;
use App\Modules\Catalog\Enums\ProductStatus;
use App\Modules\Catalog\Models\Product;

class EloquentCatalogStatistics implements CatalogStatistics
{
    public function productCounts(): array
    {
        $row = Product::query()->toBase()->whereNull('deleted_at')
            ->selectRaw('count(*) as total, coalesce(sum(status = ?), 0) as active', [ProductStatus::Active->value])->first();

        return ['total' => (int) $row->total, 'active' => (int) $row->active];
    }
}
