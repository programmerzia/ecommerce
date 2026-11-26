<?php

namespace App\Modules\Inventory\Listeners;

use App\Modules\Catalog\Events\VariantCreated;
use App\Modules\Inventory\Contracts\StockLedger;

/** INV-01: every variant has a counter row at the selling location from the moment it exists. Runs in Catalog's transaction. */
final class CreateStockCounter
{
    public function __construct(private StockLedger $ledger) {}

    public function handle(VariantCreated $event): void
    {
        $this->ledger->ensureCounters([$event->variantId]);
    }
}
