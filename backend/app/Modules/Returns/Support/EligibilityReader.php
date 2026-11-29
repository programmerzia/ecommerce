<?php

namespace App\Modules\Returns\Support;

use App\Modules\Returns\Contracts\ReturnEligibility;
use App\Modules\Returns\Contracts\ReturnStatus;
use App\Modules\Returns\Contracts\ReturnWindow;
use App\Modules\Shipping\Contracts\OrderShipments;
use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Platform\Settings\Settings;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/** ReturnEligibility, and the delivered / held quantities RequestReturn checks under the order lock. */
class EligibilityReader implements ReturnEligibility
{
    public function __construct(private OrderShipments $shipments) {}

    public function forOrder(int $orderId): ReturnWindow
    {
        [$deliveredAt, $delivered] = $this->delivered($orderId);
        $until = $this->until($deliveredAt);
        $open = $until !== null && now()->lessThanOrEqualTo($until);
        $held = $this->held($orderId);

        $returnable = [];
        foreach ($delivered as $itemId => $units) {
            $returnable[$itemId] = $open ? max(0, $units - ($held[$itemId] ?? 0)) : 0;
        }

        return new ReturnWindow($until, $returnable);
    }

    public function until(?CarbonInterface $deliveredAt): ?CarbonInterface
    {
        return $deliveredAt?->copy()->addDays((int) Settings::get('return_window_days'));
    }

    /**
     * When the order was delivered (the latest delivered shipment) and the units of each line in delivered shipments.
     *
     * @return array{0: ?CarbonInterface, 1: array<int, int>}
     */
    public function delivered(int $orderId): array
    {
        $at = null;
        $units = [];
        foreach ($this->shipments->forOrders([$orderId])[$orderId] ?? [] as $shipment) {
            if ($shipment->status !== ShipmentStatus::Delivered) {
                continue;
            }
            if ($shipment->deliveredAt !== null && ($at === null || $shipment->deliveredAt->greaterThan($at))) {
                $at = $shipment->deliveredAt;
            }
            foreach ($shipment->items as $item) {
                $units[$item['order_item_id']] = ($units[$item['order_item_id']] ?? 0) + (int) $item['quantity'];
            }
        }

        return [$at, $units];
    }

    /**
     * Units of each line held by the order's returns: the requested quantity of an open return, the received
     * quantity of a received, refunded or closed one; rejected and cancelled returns hold nothing.
     *
     * @return array<int, int> order item id => units
     */
    public function held(int $orderId): array
    {
        $open = array_map(fn (ReturnStatus $s) => $s->value, array_filter(ReturnStatus::cases(), fn (ReturnStatus $s) => $s->isOpen()));
        $void = [ReturnStatus::Rejected->value, ReturnStatus::Cancelled->value];

        return DB::table('return_items as ri')->join('returns as r', 'r.id', '=', 'ri.return_id')
            ->where('r.order_id', $orderId)->whereNotIn('r.status', $void)
            ->groupBy('ri.order_item_id')
            ->selectRaw('ri.order_item_id, sum(case when r.status in ('.implode(',', array_fill(0, count($open), '?')).') then ri.quantity else ri.resellable_quantity + ri.damaged_quantity end) as units', array_values($open))
            ->pluck('units', 'order_item_id')->map(fn ($v) => (int) $v)->all();
    }
}
