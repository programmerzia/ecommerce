<?php

namespace App\Modules\Inventory\Support;

use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Inventory\Contracts\StockAlerts;
use App\Modules\Inventory\Models\Inventory;

class DatabaseStockAlerts implements StockAlerts
{
    public function __construct(private ProductCatalog $catalog) {}

    public function counts(): array
    {
        // available = on_hand - reserved; the columns are unsigned, so compare without subtracting.
        $row = Inventory::query()->toBase()
            ->whereIn('variant_id', $this->catalog->liveVariantIdsQuery())
            ->selectRaw('count(distinct case when low_stock_threshold is not null and on_hand <= reserved + low_stock_threshold then variant_id end) as low_stock, '
                .'count(distinct case when on_hand <= reserved then variant_id end) as out_of_stock')
            ->first();

        return ['low_stock' => (int) $row->low_stock, 'out_of_stock' => (int) $row->out_of_stock];
    }
}
