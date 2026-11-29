<?php

namespace App\Modules\Inventory\Queries;

use App\Modules\Inventory\Contracts\StockReports;
use DateTimeInterface;
use Illuminate\Support\Facades\DB;

/** RPT-03: stock levels and ledger totals for the inventory report. */
class StockReportQueries implements StockReports
{
    public function levels(int $afterVariantId, int $limit): array
    {
        return DB::table('inventories')->where('variant_id', '>', $afterVariantId)
            ->selectRaw('variant_id, sum(on_hand) as on_hand, sum(reserved) as reserved, min(low_stock_threshold) as low_stock_threshold')
            ->groupBy('variant_id')->orderBy('variant_id')->limit($limit)->get()
            ->map(fn ($r) => [
                'variant_id' => (int) $r->variant_id, 'on_hand' => (int) $r->on_hand, 'reserved' => (int) $r->reserved,
                'low_stock_threshold' => $r->low_stock_threshold === null ? null : (int) $r->low_stock_threshold,
            ])->all();
    }

    public function movementTotals(DateTimeInterface $from, DateTimeInterface $to): array
    {
        return DB::table('stock_movements')->where('created_at', '>=', $from)->where('created_at', '<', $to)
            ->selectRaw('type, count(*) as movements, coalesce(sum(case when on_hand_delta > 0 then on_hand_delta end), 0) as units_in, '
                .'coalesce(sum(case when on_hand_delta < 0 then -on_hand_delta end), 0) as units_out, coalesce(sum(reserved_delta), 0) as reserved_change')
            ->groupBy('type')->orderBy('type')->get()
            ->map(fn ($r) => [
                'type' => $r->type, 'movements' => (int) $r->movements, 'units_in' => (int) $r->units_in,
                'units_out' => (int) $r->units_out, 'reserved_change' => (int) $r->reserved_change,
            ])->all();
    }
}
