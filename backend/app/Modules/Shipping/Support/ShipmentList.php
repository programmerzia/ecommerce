<?php

namespace App\Modules\Shipping\Support;

use App\Modules\Orders\Contracts\OrderDirectory;
use App\Modules\Orders\Contracts\OrderReference;
use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Modules\Shipping\Http\Requests\ListShipmentsRequest;
use App\Modules\Shipping\Models\Courier;
use App\Modules\Shipping\Models\Shipment;
use App\Platform\Http\Sorting;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/** The admin shipment list: filters, sort, a page with each row's order, and the per-status counts for the same filters. */
class ShipmentList
{
    public function __construct(private OrderDirectory $orders) {}

    /**
     * @param  array<string, mixed>  $filters  validated by ListShipmentsRequest
     * @return array{page: LengthAwarePaginator<int, Shipment>, orders: array<int, OrderReference>, counts: array<string, int>}
     */
    public function handle(array $filters, int $perPage): array
    {
        $page = $this->filtered($filters, withStatus: true)
            ->with('courier:id,code')
            ->tap(fn (Builder $q) => Sorting::apply($q, $filters['sort'] ?? null, ListShipmentsRequest::SORTS, '-booked_at', 'shipments.id'))
            ->paginate($perPage, ['shipments.*']);

        $rows = $page->getCollection();
        $settled = DB::table('cod_settlement_items')->whereIn('shipment_id', $rows->pluck('id'))->pluck('shipment_id')->flip();
        foreach ($rows as $shipment) {
            $shipment->setAttribute('cod_settled', isset($settled[$shipment->id]));
        }

        $counts = array_fill_keys(array_map(fn (ShipmentStatus $s) => $s->value, ShipmentStatus::cases()), 0);
        foreach ($this->filtered($filters, withStatus: false)->toBase()->reorder()->selectRaw('shipments.status as s, count(*) as c')->groupBy('shipments.status')->pluck('c', 's') as $status => $count) {
            $counts[$status] = (int) $count;
        }

        return ['page' => $page, 'orders' => $this->orders->references($rows->pluck('order_id')->unique()->values()->all()), 'counts' => $counts];
    }

    /** @param  array<string, mixed>  $f */
    private function filtered(array $f, bool $withStatus): Builder
    {
        $query = Shipment::query();

        if ($withStatus && isset($f['status'])) {
            $query->where('shipments.status', $f['status']);
        }
        if (isset($f['courier'])) {
            $query->whereIn('shipments.courier_id', Courier::query()->where('code', $f['courier'])->select('id'));
        }
        if (isset($f['zone'])) {
            $query->whereIn('shipments.order_id', $this->orders->idsInZone($f['zone']));
        }
        if (isset($f['date_from'])) {
            $query->where('shipments.booked_at', '>=', $f['date_from'].' 00:00:00');
        }
        if (isset($f['date_to'])) {
            $query->where('shipments.booked_at', '<=', $f['date_to'].' 23:59:59');
        }
        if (! empty($f['q'])) {
            $like = '%'.addcslashes(trim($f['q']), '%_\\').'%';
            $orderIds = $this->orders->idsMatching($f['q']);
            $query->where(fn (Builder $w) => $w->where('shipments.consignment_id', 'like', $like)->orWhereIn('shipments.order_id', $orderIds));
        }
        if (! empty($f['cod_unsettled'])) {
            $query->where('shipments.status', ShipmentStatus::Delivered->value)->where('shipments.cod_amount', '>', 0)
                ->whereNotIn('shipments.id', DB::table('cod_settlement_items')->select('shipment_id'));
        }

        return $query;
    }
}
