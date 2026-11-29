<?php

namespace App\Modules\Inventory\Actions;

use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Identity\Contracts\StaffDirectory;
use App\Modules\Inventory\Http\Requests\ListAllStockMovementsRequest;
use App\Modules\Inventory\Models\InventoryLocation;
use App\Modules\Inventory\Models\StockMovement;
use App\Platform\Http\Sorting;
use Illuminate\Pagination\LengthAwarePaginator;

/** The stock ledger across all variants of the selling location, with each row's SKU, product and staff name. */
class ListAllStockMovements
{
    public function __construct(private ProductCatalog $catalog, private StaffDirectory $staff) {}

    /**
     * @param  array<string, mixed>  $filters  validated by ListAllStockMovementsRequest
     * @return LengthAwarePaginator<int, StockMovement> each row has `variant` (a VariantSnapshot or null) and `staff_name` set
     */
    public function handle(array $filters, int $perPage): LengthAwarePaginator
    {
        $page = StockMovement::query()
            ->whereIn('location_id', InventoryLocation::query()->where('code', InventoryLocation::MAIN)->select('id'))
            ->when($filters['type'] ?? null, fn ($q, $v) => $q->where('type', $v))
            ->when($filters['variant_id'] ?? null, fn ($q, $v) => $q->where('variant_id', $v))
            ->when($filters['sku'] ?? null, fn ($q, $v) => $q->whereIn('variant_id', $this->catalog->liveVariantIdsQuery($v)))
            ->when($filters['staff_id'] ?? null, fn ($q, $v) => $q->where('staff_id', $v))
            ->when($filters['date_from'] ?? null, fn ($q, $v) => $q->where('created_at', '>=', $v.' 00:00:00'))
            ->when($filters['date_to'] ?? null, fn ($q, $v) => $q->where('created_at', '<=', $v.' 23:59:59'))
            ->tap(fn ($q) => Sorting::apply($q, $filters['sort'] ?? null, ListAllStockMovementsRequest::SORTS, '-created_at'))
            ->paginate($perPage, ['id', 'variant_id', 'type', 'on_hand_delta', 'reserved_delta', 'on_hand_after', 'reserved_after', 'reference_type', 'reference_id', 'staff_id', 'note', 'created_at']);

        $rows = $page->getCollection();
        $snapshots = $this->catalog->variantsForSale($rows->pluck('variant_id')->unique()->values()->all());
        $names = $this->staff->names($rows->pluck('staff_id')->filter()->unique()->values()->all());
        foreach ($rows as $row) {
            $row->setRelation('variant', $snapshots[$row->variant_id] ?? null);
            $row->setAttribute('staff_name', $names[$row->staff_id] ?? null);
        }

        return $page;
    }
}
