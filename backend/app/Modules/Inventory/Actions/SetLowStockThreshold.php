<?php

namespace App\Modules\Inventory\Actions;

use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\InventoryLocation;
use App\Modules\Inventory\Support\StockableVariant;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

/** `null` clears the variant's own threshold (the store default applies, INV-06). */
class SetLowStockThreshold
{
    public function __construct(private StockLedger $ledger, private StockableVariant $variants) {}

    public function handle(int $variantId, ?int $threshold): Inventory
    {
        $this->variants->assert($variantId);
        $this->ledger->ensureCounters([$variantId]);

        return DB::transaction(function () use ($variantId, $threshold) {
            $counter = Inventory::query()
                ->where('variant_id', $variantId)
                ->whereIn('location_id', InventoryLocation::query()->where('code', InventoryLocation::MAIN)->select('id'))
                ->lockForUpdate()
                ->firstOrFail(['id', 'variant_id', 'location_id', 'on_hand', 'reserved', 'low_stock_threshold']);

            $before = $counter->low_stock_threshold;
            Inventory::query()->whereKey($counter->id)->update(['low_stock_threshold' => $threshold, 'updated_at' => now()]);
            $counter->setRawAttributes(['low_stock_threshold' => $threshold] + $counter->getAttributes(), true);

            if ($before !== $threshold) {
                Audit::record('inventory.threshold_changed', $counter, ['low_stock_threshold' => $before], ['low_stock_threshold' => $threshold]);
            }

            return $counter;
        });
    }
}
