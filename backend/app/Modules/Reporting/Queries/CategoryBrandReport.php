<?php

namespace App\Modules\Reporting\Queries;

use App\Modules\Catalog\Contracts\CatalogReports;
use App\Modules\Orders\Contracts\OrderReports;
use App\Modules\Reporting\Support\ReportRange;
use App\Modules\Reporting\Support\Reports;
use App\Platform\Money\Money;

/** RPT-02 sales share by primary category or by brand (products without a brand are listed as id null). */
final class CategoryBrandReport
{
    /** @param  'category'|'brand'  $dimension @return array<string, mixed> */
    public static function get(ReportRange $range, string $dimension): array
    {
        return Reports::cached($dimension, $range, [], fn () => self::build($range, $dimension));
    }

    /** @return array<string, mixed> */
    public static function build(ReportRange $range, string $dimension): array
    {
        $sales = app(OrderReports::class)->salesByProduct($range->start, $range->end);
        $dims = app(CatalogReports::class)->dimensions(array_column($sales, 'product_id'));

        $groups = [];
        foreach ($sales as $s) {
            $d = $dims[$s['product_id']] ?? null;
            $id = $d[$dimension.'_id'] ?? null;
            $key = $id ?? 0;
            $g = $groups[$key] ?? ['id' => $id, 'name_en' => $d[$dimension.'_name_en'] ?? null, 'name_bn' => $d[$dimension.'_name_bn'] ?? null,
                'units' => 0, 'products' => 0, 'revenue' => Money::zero(), 'cost' => Money::zero()];
            $g['units'] += $s['units'];
            $g['products']++;
            $g['revenue'] = $g['revenue']->plus(Reports::money($s['revenue']));
            $g['cost'] = $g['cost']->plus(Reports::money($s['cost']));
            $groups[$key] = $g;
        }

        usort($groups, fn ($a, $b) => [$b['revenue']->poisha, $a['id']] <=> [$a['revenue']->poisha, $b['id']]);
        $total = array_reduce($groups, fn (int $c, array $g) => $c + $g['revenue']->poisha, 0);

        return [
            'period' => $range->toArray(),
            'total_revenue' => Money::fromPoisha($total),
            'rows' => array_map(fn (array $g) => [
                'id' => $g['id'], 'name_en' => $g['name_en'], 'name_bn' => $g['name_bn'], 'products_sold' => $g['products'], 'units' => $g['units'],
                'revenue' => $g['revenue'], 'cost' => $g['cost'], 'gross_margin' => $g['revenue']->minus($g['cost']),
                'share_bp' => Reports::shareBp($g['revenue']->poisha, $total),
            ], $groups),
        ];
    }
}
