<?php

namespace App\Modules\Payments\Listeners;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Payments\Contracts\OrderPayments;
use App\Modules\Payments\Contracts\PaymentStatus;
use App\Modules\Payments\Gateways\CashOnDeliveryGateway;
use App\Modules\Shipping\Events\ShipmentDelivered;
use App\Modules\Shipping\Events\ShipmentReturned;
use App\Platform\Http\ApiException;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * PAY-09: the courier's outcome settles a COD payment. Delivered -> `paid` (the courier collected the cash);
 * returned to the merchant -> `cancelled`. Only a COD payment still `pending` is touched, so a prepaid order,
 * a replayed event or a concurrent run changes nothing. Queued after the shipment commit and retried on failure.
 * The actor of the payment history row is whoever recorded the shipment outcome.
 */
class SettleCodOnShipmentOutcome implements ShouldQueue
{
    public bool $afterCommit = true;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [10, 60, 300];

    public function __construct(private OrderPayments $payments) {}

    public function handle(ShipmentDelivered|ShipmentReturned $event): void
    {
        $payment = $this->payments->forOrders([$event->orderId])[$event->orderId] ?? null;
        if ($payment === null || $payment->method !== CashOnDeliveryGateway::PROVIDER || $payment->status !== PaymentStatus::Pending) {
            return;
        }

        [$to, $note] = $event instanceof ShipmentDelivered
            ? [PaymentStatus::Paid, __('Cash collected on delivery (shipment :id)', ['id' => $event->trackingNumber])]
            : [PaymentStatus::Cancelled, __('Parcel returned to merchant (shipment :id)', ['id' => $event->trackingNumber])];

        $actor = match ($event->actorType) {
            Actor::STAFF => Actor::staff((int) $event->actorId),
            Actor::CUSTOMER => Actor::customer($event->actorId),
            default => Actor::system(),
        };

        try {
            $this->payments->transition($payment->publicId, $to, $actor, $note);
        } catch (ApiException $e) {
            if ($e->errorCode !== 'INVALID_STATUS_TRANSITION') {   // a concurrent run moved it first
                throw $e;
            }
        }
    }
}
