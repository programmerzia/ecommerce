<?php

namespace App\Modules\Reporting\Queries;

use App\Modules\Catalog\Contracts\CatalogReports;
use App\Modules\Orders\Contracts\OrderReports;
use App\Modules\Reporting\Support\ReportRange;
use App\Modules\Reporting\Support\Reports;

/** RPT-02 top products or variants from the order item snapshots, plus the active products that did not sell. */
final class ProductReport
{
    public const SORTS = ['units', 'revenue', 'margin'];

    public const NO_SALES_LIMIT = 50;

    /**
     * @param  array{group_by?: string, category_id?: int|null, brand_id?: int|null, sort?: string, limit?: int}  $p
     * @return array<string, mixed>
     */
    public static function get(ReportRange $range, array $p = []): array
    {
        $p = self::normalise($p);

        return Reports::cached('products', $range, $p, fn () => self::build($range, $p));
    }

    /** @param  array<string, mixed>  $p @return array<string, mixed> */
    public static function normalise(array $p): array
    {
        return [
            'group_by' => $p['group_by'] ?? 'product', 'category_id' => isset($p['category_id']) ? (int) $p['category_id'] : null,
            'brand_id' => isset($p['brand_id']) ? (int) $p['brand_id'] : null, 'sort' => $p['sort'] ?? 'revenue', 'limit' => (int) ($p['limit'] ?? 10),
        ];
    }

    /** @param  array<string, mixed>  $p @return array<string, mixed> */
    public static function build(ReportRange $range, array $p): array
    {
        $orders = app(OrderReports::class);
        $catalog = app(CatalogReports::class);
        $filtered = $p['category_id'] !== null || $p['brand_id'] !== null;
        $ids = $filtered ? $catalog->productIds($p['category_id'], $p['brand_id']) : null;

        $rows = $ids === [] ? [] : $orders->productSales($range->start, $range->end, $p['group_by'], $ids, $p['sort'], $p['limit']);
        $sold = $orders->soldProductIds($range->start, $range->end);

        return [
            'period' => $range->toArray(), 'group_by' => $p['group_by'], 'sort' => $p['sort'], 'limit' => $p['limit'],
            'items' => array_map(fn (array $r) => self::present($r), $rows),
            'no_sales' => $catalog->unsoldProducts($sold, $range->end, $p['category_id'], $p['brand_id'], self::NO_SALES_LIMIT),
        ];
    }

    /** @param  array<string, mixed>  $r @return array<string, mixed> */
    public static function present(array $r): array
    {
        $revenue = Reports::money($r['revenue']);
        $cost = Reports::money($r['cost']);
        $margin = $revenue->minus($cost);

        return [
            'product_id' => $r['product_id'], 'variant_id' => $r['variant_id'], 'sku' => $r['sku'], 'name_en' => $r['name_en'], 'name_bn' => $r['name_bn'],
            'variant_label_en' => $r['variant_label_en'], 'variant_label_bn' => $r['variant_label_bn'],
            'units' => $r['units'], 'revenue' => $revenue, 'cost' => $cost, 'gross_margin' => $margin,
            'margin_bp' => Reports::shareBp($margin->poisha, $revenue->poisha), 'units_without_cost' => $r['units_without_cost'],
        ];
    }
}
