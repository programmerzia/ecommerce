<?php

namespace App\Modules\Reporting\Queries;

use App\Modules\Catalog\Contracts\CatalogReports;
use App\Modules\Inventory\Contracts\StockReports;
use App\Modules\Orders\Contracts\OrderReports;
use App\Modules\Reporting\Support\ReportRange;
use App\Modules\Reporting\Support\Reports;
use App\Platform\Money\Money;
use Carbon\CarbonImmutable;
use Generator;

/**
 * RPT-03 inventory: valuation at purchase cost and at selling price (live variants, on hand), low stock and out of stock lists (the
 * dashboard's definitions), slow movers (stock on hand, no sale in N days) and ledger movement totals for the period.
 */
final class InventoryReport
{
    public const CHUNK = 500;

    /** @return array<string, mixed> */
    public static function get(ReportRange $range, int $slowDays = 30, int $limit = 50): array
    {
        return Reports::cached('inventory', $range, ['slow_days' => $slowDays, 'limit' => $limit], fn () => self::build($range, $slowDays, $limit));
    }

    /**
     * Every live variant with stock, one chunk of rows at a time. Row: variant id, catalog data, `on_hand`, `reserved`, `available`,
     * `threshold`, `cost` (Money|null), `price` (Money), `last_sold_at` (string|null, only when `$withSales`).
     *
     * @return Generator<int, array<string, mixed>>
     */
    public static function variantRows(bool $withSales = false): Generator
    {
        $stock = app(StockReports::class);
        $catalog = app(CatalogReports::class);
        $after = 0;
        while (($levels = $stock->levels($after, self::CHUNK)) !== []) {
            $after = end($levels)['variant_id'];
            $ids = array_column($levels, 'variant_id');
            $variants = $catalog->variants($ids);
            $sold = $withSales ? app(OrderReports::class)->lastSoldAt(array_keys($variants)) : [];
            foreach ($levels as $l) {
                $v = $variants[$l['variant_id']] ?? null;
                if ($v === null) {
                    continue;
                }
                yield [
                    'variant_id' => $l['variant_id'], 'product_id' => $v['product_id'], 'sku' => $v['sku'], 'name_en' => $v['name_en'], 'name_bn' => $v['name_bn'],
                    'is_active' => $v['is_active'], 'on_hand' => $l['on_hand'], 'reserved' => $l['reserved'], 'available' => max(0, $l['on_hand'] - $l['reserved']),
                    'threshold' => $l['low_stock_threshold'], 'price' => Reports::money($v['selling_price']),
                    'cost' => $v['purchase_cost'] === null ? null : Reports::money($v['purchase_cost']), 'last_sold_at' => $sold[$l['variant_id']] ?? null,
                ];
            }
        }
    }

    /** @return array<string, mixed> */
    public static function build(ReportRange $range, int $slowDays, int $limit): array
    {
        $atCost = Money::zero();
        $atPrice = Money::zero();
        $units = 0;
        $withoutCost = 0;
        $low = [];
        $out = [];
        $slow = [];
        $lowCount = $outCount = $slowCount = 0;
        $cutoff = CarbonImmutable::now()->subDays($slowDays)->format('Y-m-d H:i:s');

        foreach (self::variantRows(true) as $r) {
            $units += $r['on_hand'];
            $atPrice = $atPrice->plus($r['price']->times($r['on_hand']));
            if ($r['cost'] === null) {
                $withoutCost += $r['on_hand'];
            } else {
                $atCost = $atCost->plus($r['cost']->times($r['on_hand']));
            }
            $row = fn () => self::listRow($r);
            if ($r['on_hand'] <= $r['reserved']) {
                $outCount++;
                $out[] = $row();
            }
            if ($r['threshold'] !== null && $r['on_hand'] <= $r['reserved'] + $r['threshold']) {
                $lowCount++;
                $low[] = $row();
            }
            if ($r['on_hand'] > 0 && ($r['last_sold_at'] === null || $r['last_sold_at'] < $cutoff)) {
                $slowCount++;
                $slow[] = $row() + ['last_sold_at' => $r['last_sold_at'], 'value_at_cost' => $r['cost']?->times($r['on_hand'])];
            }
            // Keep memory flat on a big catalogue: only the lists' heads are needed.
            foreach ([&$low, &$out] as &$list) {
                if (count($list) > $limit * 4) {
                    usort($list, fn ($a, $b) => [$a['available'], $a['variant_id']] <=> [$b['available'], $b['variant_id']]);
                    $list = array_slice($list, 0, $limit);
                }
            }
            unset($list);
            if (count($slow) > $limit * 4) {
                $slow = self::topSlow($slow, $limit);
            }
        }

        $byAvailable = fn (array $rows) => array_slice(self::sortBy($rows, fn ($a, $b) => [$a['available'], $a['variant_id']] <=> [$b['available'], $b['variant_id']]), 0, $limit);

        return [
            'period' => $range->toArray(),
            'valuation' => ['units_on_hand' => $units, 'at_cost' => $atCost, 'at_selling_price' => $atPrice, 'units_without_cost' => $withoutCost],
            'low_stock' => ['count' => $lowCount, 'items' => $byAvailable($low)],
            'out_of_stock' => ['count' => $outCount, 'items' => $byAvailable($out)],
            'slow_movers' => ['days' => $slowDays, 'count' => $slowCount, 'items' => self::topSlow($slow, $limit)],
            'movements' => array_map(fn (array $m) => $m, app(StockReports::class)->movementTotals($range->start, $range->end)),
        ];
    }

    /** @param  array<string, mixed>  $r @return array<string, mixed> */
    private static function listRow(array $r): array
    {
        return [
            'variant_id' => $r['variant_id'], 'product_id' => $r['product_id'], 'sku' => $r['sku'], 'name_en' => $r['name_en'], 'name_bn' => $r['name_bn'],
            'on_hand' => $r['on_hand'], 'reserved' => $r['reserved'], 'available' => $r['available'], 'low_stock_threshold' => $r['threshold'],
        ];
    }

    /** Slow movers with the most stock first. @param list<array<string, mixed>> $rows @return list<array<string, mixed>> */
    private static function topSlow(array $rows, int $limit): array
    {
        return array_slice(self::sortBy($rows, fn ($a, $b) => [$b['on_hand'], $a['variant_id']] <=> [$a['on_hand'], $b['variant_id']]), 0, $limit);
    }

    /** @param  list<array<string, mixed>>  $rows @return list<array<string, mixed>> */
    private static function sortBy(array $rows, callable $cmp): array
    {
        usort($rows, $cmp);

        return $rows;
    }
}
