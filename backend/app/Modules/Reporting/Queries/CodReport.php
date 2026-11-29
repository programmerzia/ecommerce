<?php

namespace App\Modules\Reporting\Queries;

use App\Modules\Orders\Contracts\OrderReports;
use App\Modules\Reporting\Support\ReportRange;
use App\Modules\Reporting\Support\Reports;
use App\Modules\Shipping\Contracts\DeliveryReports;
use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Platform\Money\Money;
use Generator;

/**
 * RPT-03 cash on delivery over the shipments booked in the period: `collected` = COD amount of delivered parcels (cash the courier
 * took), `settled` = of that, already in a settled COD settlement, `outstanding` = collected - settled (the courier still owes it),
 * `at_risk` = COD amount of parcels still moving. Success and return rates are over the parcels that ended (delivered + returned).
 */
final class CodReport
{
    public const CHUNK = 1000;

    /** @return array<string, mixed> */
    public static function get(ReportRange $range): array
    {
        return Reports::cached('cod', $range, [], fn () => self::build($range));
    }

    /**
     * Shipment rows of the period, with the order's delivery zone, in chunks.
     *
     * @return Generator<int, array<string, mixed>>
     */
    public static function rows(ReportRange $range): Generator
    {
        $shipments = app(DeliveryReports::class);
        $after = 0;
        while (($rows = $shipments->shipmentRows($range->start, $range->end, $after, self::CHUNK)) !== []) {
            $after = end($rows)['id'];
            $zones = app(OrderReports::class)->zonesOf(array_values(array_unique(array_column($rows, 'order_id'))));
            foreach ($rows as $r) {
                yield $r + ['zone' => $zones[$r['order_id']] ?? null];
            }
        }
    }

    /** @return array<string, mixed> */
    public static function build(ReportRange $range): array
    {
        $total = self::bucket();
        $byCourier = [];
        $byZone = [];
        foreach (self::rows($range) as $r) {
            self::add($total, $r);
            $byCourier[$r['courier_name']] ??= self::bucket();
            self::add($byCourier[$r['courier_name']], $r);
            $byZone[$r['zone'] ?? ''] ??= self::bucket();
            self::add($byZone[$r['zone'] ?? ''], $r);
        }
        ksort($byCourier);
        ksort($byZone);

        return [
            'period' => $range->toArray(),
            'totals' => self::present($total),
            'by_courier' => array_values(array_map(fn (string $k, array $b) => ['courier' => $k] + self::present($b), array_keys($byCourier), $byCourier)),
            'by_zone' => array_values(array_map(fn (string $k, array $b) => ['zone' => $k === '' ? null : $k] + self::present($b), array_keys($byZone), $byZone)),
        ];
    }

    /** @return array<string, mixed> */
    private static function bucket(): array
    {
        return ['shipments' => 0, 'delivered' => 0, 'returned' => 0, 'in_flight' => 0, 'cancelled' => 0,
            'collected' => Money::zero(), 'settled' => Money::zero(), 'returned_cod' => Money::zero(), 'at_risk' => Money::zero()];
    }

    /** @param  array<string, mixed>  $b @param  array<string, mixed>  $r */
    private static function add(array &$b, array $r): void
    {
        $cod = Reports::money($r['cod_amount']);
        $b['shipments']++;
        switch ($r['status']) {
            case ShipmentStatus::Delivered->value:
                $b['delivered']++;
                $b['collected'] = $b['collected']->plus($cod);
                if ($r['settled']) {
                    $b['settled'] = $b['settled']->plus($cod);
                }
                break;
            case ShipmentStatus::ReturnedToMerchant->value:
                $b['returned']++;
                $b['returned_cod'] = $b['returned_cod']->plus($cod);
                break;
            case ShipmentStatus::Cancelled->value:
                $b['cancelled']++;
                break;
            default:
                $b['in_flight']++;
                $b['at_risk'] = $b['at_risk']->plus($cod);
        }
    }

    /** @param  array<string, mixed>  $b @return array<string, mixed> */
    private static function present(array $b): array
    {
        $ended = $b['delivered'] + $b['returned'];

        return [
            'shipments' => $b['shipments'], 'delivered' => $b['delivered'], 'returned' => $b['returned'], 'in_flight' => $b['in_flight'], 'cancelled' => $b['cancelled'],
            'success_bp' => Reports::shareBp($b['delivered'], $ended), 'return_bp' => Reports::shareBp($b['returned'], $ended),
            'cod_collected' => $b['collected'], 'cod_settled' => $b['settled'], 'cod_outstanding' => $b['collected']->minus($b['settled']),
            'cod_returned' => $b['returned_cod'], 'cod_at_risk' => $b['at_risk'],
        ];
    }
}
