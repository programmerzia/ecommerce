<?php

namespace App\Modules\Inventory\Actions;

use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Inventory\Http\Requests\ListInventoryRequest;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\InventoryLocation;
use App\Platform\Http\Sorting;
use App\Platform\Settings\Settings;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * One row per live variant at the selling location, with its product data from Catalog's contract.
 * Four to six queries however many rows: location, count, page, the catalog snapshots.
 * Low stock = available <= the variant's own threshold, or the store-wide `low_stock_default_threshold` setting
 * when it has none (INV-06). Out of stock = available <= 0.
 */
class ListInventory
{
    public function __construct(private ProductCatalog $catalog) {}

    /**
     * @param  array{q?: string, low_stock?: bool, out_of_stock?: bool, sort?: string}  $filters
     * @return LengthAwarePaginator<int, Inventory> each item has the `variant` relation set to its VariantSnapshot
     */
    public function handle(array $filters, int $perPage): LengthAwarePaginator
    {
        $page = Inventory::query()
            ->whereIn('location_id', InventoryLocation::query()->where('code', InventoryLocation::MAIN)->select('id'))
            ->whereIn('variant_id', $this->catalog->liveVariantIdsQuery($filters['q'] ?? null))
            ->when($filters['low_stock'] ?? false, fn ($q) => $q->whereRaw('on_hand <= reserved + COALESCE(low_stock_threshold, ?)', [(int) Settings::get('low_stock_default_threshold')]))
            ->when($filters['out_of_stock'] ?? false, fn ($q) => $q->whereRaw('on_hand - reserved <= 0'))
            ->tap(fn ($q) => Sorting::apply($q, $filters['sort'] ?? null, ListInventoryRequest::SORTS, 'variant_id', 'variant_id'))
            ->paginate($perPage, ['id', 'variant_id', 'on_hand', 'reserved', 'low_stock_threshold']);

        $snapshots = $this->catalog->variantsForSale($page->getCollection()->pluck('variant_id')->all());
        foreach ($page->getCollection() as $row) {
            $row->setRelation('variant', $snapshots[$row->variant_id] ?? null);
        }

        return $page;
    }
}
