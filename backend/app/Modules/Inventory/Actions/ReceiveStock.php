<?php

namespace App\Modules\Inventory\Actions;

use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Inventory\Contracts\StockLevel;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\InventoryLocation;
use App\Modules\Inventory\Support\StockableVariant;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

/** Stock receive (purchase or opening count): the ledger write and the audit row commit together. */
class ReceiveStock
{
    public function __construct(private StockLedger $ledger, private StockableVariant $variants) {}

    public function handle(int $variantId, int $quantity, RestockReason $reason, ?string $note, int $staffId): StockLevel
    {
        $this->variants->assert($variantId);

        return DB::transaction(function () use ($variantId, $quantity, $reason, $note, $staffId) {
            $level = $this->ledger->restock($variantId, $quantity, $reason, staffId: $staffId, note: $note);

            $counter = Inventory::query()
                ->where('variant_id', $variantId)
                ->whereIn('location_id', InventoryLocation::query()->where('code', InventoryLocation::MAIN)->select('id'))
                ->first(['id', 'variant_id', 'location_id']);
            Audit::record('inventory.restocked', $counter, ['on_hand' => $level->onHand - $quantity], [
                'on_hand' => $level->onHand, 'quantity' => $quantity, 'reason' => $reason->value, 'note' => $note,
            ]);

            return $level;
        });
    }
}
