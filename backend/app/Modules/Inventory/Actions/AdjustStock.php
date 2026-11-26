<?php

namespace App\Modules\Inventory\Actions;

use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Inventory\Contracts\StockLevel;
use App\Modules\Inventory\Support\StockableVariant;
use App\Platform\Http\ApiException;

/** Manual count correction. The ledger writes the movement and the `inventory.adjusted` audit row. */
class AdjustStock
{
    public function __construct(private StockLedger $ledger, private StockableVariant $variants) {}

    /** @throws ApiException OUT_OF_STOCK when a decrease would go below what is reserved */
    public function handle(int $variantId, int $delta, string $reason, int $staffId): StockLevel
    {
        $this->variants->assert($variantId);

        return $this->ledger->adjust($variantId, $delta, $reason, $staffId);
    }
}
