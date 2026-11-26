<?php

namespace App\Modules\Inventory\Console;

use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Inventory\Contracts\StockLedger;
use Illuminate\Console\Command;

/** Creates the missing counter rows (0 on hand) for every live variant, e.g. for variants created before INV-01. Idempotent. */
class BackfillStockCounters extends Command
{
    protected $signature = 'inventory:backfill-counters';

    protected $description = 'Create a stock counter row at the selling location for every variant that has none';

    public function handle(ProductCatalog $catalog, StockLedger $ledger): int
    {
        $after = 0;
        $seen = 0;
        while (($ids = $catalog->liveVariantIds($after, 500)) !== []) {
            $ledger->ensureCounters($ids);
            $seen += count($ids);
            $after = end($ids);
        }

        $this->info("Stock counters ensured for {$seen} variant(s).");

        return self::SUCCESS;
    }
}
