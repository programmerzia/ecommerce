<?php

namespace App\Modules\Inventory\Support;

use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Inventory\Contracts\StockAlerts;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\InventoryLocation;
use App\Platform\Settings\Settings;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class DatabaseStockAlerts implements StockAlerts
{
    public function __construct(private ProductCatalog $catalog) {}

    public function counts(): array
    {
        // available = on_hand - reserved; the columns are unsigned, so compare without subtracting.
        $row = Inventory::query()->toBase()
            ->whereIn('variant_id', $this->catalog->liveVariantIdsQuery())
            ->selectRaw('count(distinct case when on_hand <= reserved + COALESCE(low_stock_threshold, ?) then variant_id end) as low_stock, '
                .'count(distinct case when on_hand <= reserved then variant_id end) as out_of_stock', [(int) Settings::get('low_stock_default_threshold')])
            ->first();

        return ['low_stock' => (int) $row->low_stock, 'out_of_stock' => (int) $row->out_of_stock];
    }

    public function variantIdsInState(string $state): Builder
    {
        $default = (int) Settings::get('low_stock_default_threshold');
        $query = DB::table('inventories as stk_i')
            ->join('inventory_locations as stk_l', 'stk_l.id', '=', 'stk_i.location_id')
            ->where('stk_l.code', InventoryLocation::MAIN)
            ->select('stk_i.variant_id');

        // Unsigned counters: compare without subtracting.
        return match ($state) {
            'out' => $query->whereColumn('stk_i.on_hand', '<=', 'stk_i.reserved'),
            'low' => $query->whereColumn('stk_i.on_hand', '>', 'stk_i.reserved')
                ->whereRaw('stk_i.on_hand <= stk_i.reserved + COALESCE(stk_i.low_stock_threshold, ?)', [$default]),
            default => $query->whereRaw('stk_i.on_hand > stk_i.reserved + COALESCE(stk_i.low_stock_threshold, ?)', [$default]),
        };
    }
}
