<?php

namespace App\Modules\Shipping\Queries;

use App\Modules\Shipping\Contracts\DeliveryReports;
use DateTimeInterface;
use Illuminate\Support\Facades\DB;

/** RPT-03: shipment rows for the COD report. */
class DeliveryReportQueries implements DeliveryReports
{
    public function shipmentRows(DateTimeInterface $from, DateTimeInterface $to, int $afterId, int $limit): array
    {
        $settled = DB::table('cod_settlement_items')->join('cod_settlements', 'cod_settlements.id', '=', 'cod_settlement_items.cod_settlement_id')
            ->where('cod_settlements.status', 'settled')->whereColumn('cod_settlement_items.shipment_id', 'shipments.id')->selectRaw('1');

        return DB::table('shipments')->where('booked_at', '>=', $from)->where('booked_at', '<', $to)->where('id', '>', $afterId)
            ->orderBy('id')->limit($limit)->select(['id', 'order_id', 'courier_name', 'consignment_id', 'status', 'cod_amount', 'delivery_fee', 'booked_at', 'delivered_at', 'returned_at'])
            ->selectRaw('exists ('.$settled->toSql().') as settled', $settled->getBindings())->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id, 'order_id' => (int) $r->order_id, 'courier_name' => $r->courier_name, 'consignment_id' => $r->consignment_id,
                'status' => $r->status, 'cod_amount' => (string) $r->cod_amount, 'delivery_fee' => (string) $r->delivery_fee,
                'booked_at' => (string) $r->booked_at, 'delivered_at' => $r->delivered_at === null ? null : (string) $r->delivered_at,
                'returned_at' => $r->returned_at === null ? null : (string) $r->returned_at, 'settled' => (bool) $r->settled,
            ])->all();
    }
}
