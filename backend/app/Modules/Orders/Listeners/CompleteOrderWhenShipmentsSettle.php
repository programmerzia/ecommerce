<?php

namespace App\Modules\Orders\Listeners;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderLifecycle;
use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Shipping\Contracts\OrderShipments;
use App\Modules\Shipping\Events\ShipmentDelivered;
use App\Modules\Shipping\Events\ShipmentReturned;
use App\Platform\Http\ApiException;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * SHP-07: when every live shipment of an order is delivered or returned to the merchant, the order moves
 * `processing -> completed` through OrderLifecycle (actor: system). Queued after the shipment commit, retried on
 * failure; idempotent: an order that is no longer `processing` (already completed by a concurrent run) is left alone.
 */
class CompleteOrderWhenShipmentsSettle implements ShouldQueue
{
    public bool $afterCommit = true;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [10, 60, 300];

    public function __construct(private OrderLifecycle $lifecycle, private OrderShipments $shipments) {}

    public function handle(ShipmentDelivered|ShipmentReturned $event): void
    {
        if ($this->lifecycle->statusOf($event->orderPublicId) !== OrderStatus::Processing || ! $this->shipments->allSettled($event->orderId)) {
            return;
        }

        try {
            $this->lifecycle->transition($event->orderPublicId, OrderStatus::Completed, Actor::system(),
                __('Every shipment delivered or returned'), OrderStatus::Processing);
        } catch (ApiException $e) {
            if ($e->errorCode !== 'INVALID_STATUS_TRANSITION') {   // someone else completed it first
                throw $e;
            }
        }
    }
}
