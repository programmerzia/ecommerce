<?php

namespace App\Modules\Inventory\Actions;

use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\InventoryLocation;
use App\Modules\Inventory\Models\StockMovement;
use Illuminate\Pagination\LengthAwarePaginator;

/** The ledger of one variant, newest first. 404 when the variant has no counter row at all. */
class ListStockMovements
{
    /** @return LengthAwarePaginator<int, StockMovement> */
    public function handle(int $variantId, int $perPage): LengthAwarePaginator
    {
        $locations = InventoryLocation::query()->where('code', InventoryLocation::MAIN)->select('id');

        Inventory::query()->where('variant_id', $variantId)->whereIn('location_id', $locations)->firstOrFail(['id']);

        return StockMovement::query()
            ->where('variant_id', $variantId)
            ->whereIn('location_id', $locations)
            ->orderByDesc('id')
            ->paginate($perPage, ['id', 'variant_id', 'type', 'on_hand_delta', 'reserved_delta', 'on_hand_after', 'reserved_after', 'reference_type', 'reference_id', 'staff_id', 'note', 'created_at']);
    }
}
