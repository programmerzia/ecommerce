<?php

namespace App\Modules\Notifications\Listeners;

use App\Modules\Notifications\Actions\WriteInboxEntry;
use App\Modules\Notifications\Contracts\Notify;
use App\Modules\Notifications\Support\MoneyText;
use App\Modules\Notifications\Support\NotificationEvents;
use App\Modules\Orders\Contracts\OrderNotificationReader;
use App\Modules\Shipping\Events\ShipmentEvent;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * NTF-03: customer SMS for the shipment lifecycle (dispatched with tracking link, out for delivery, delivered, returned).
 * Queued after commit on the `notifications` queue; dedupe scope is `shipment:<id>`.
 *
 * Handles every Shipping\Events\ShipmentEvent subclass: the payload carries the order id, shipment id, courier name,
 * tracking number and customer-facing tracking URL (falls back to the tracking number). One message per shipment and
 * event, so a courier reattempt (a second out-for-delivery) does not text again.
 */
class SendShipmentMessage implements ShouldQueue
{
    public bool $afterCommit = true;

    public string $queue = 'notifications';

    public function __construct(private Notify $notify, private OrderNotificationReader $orders, private WriteInboxEntry $inbox) {}

    public function onDispatched(ShipmentEvent $event): void
    {
        $this->send(NotificationEvents::SHIPMENT_DISPATCHED, $event);
    }

    public function onOutForDelivery(ShipmentEvent $event): void
    {
        $this->send(NotificationEvents::SHIPMENT_OUT_FOR_DELIVERY, $event);
    }

    public function onDelivered(ShipmentEvent $event): void
    {
        $this->send(NotificationEvents::SHIPMENT_DELIVERED, $event);
    }

    public function onReturned(ShipmentEvent $event): void
    {
        $this->send(NotificationEvents::SHIPMENT_RETURNED, $event);
    }

    private function send(string $notification, ShipmentEvent $event): void
    {
        $order = $this->orders->find($event->orderId);
        if ($order === null) {
            return;
        }

        $number = $event->trackingNumber;

        $variables = [
            'name' => $order->customerName,
            'order_number' => $order->orderNumber,
            'total' => MoneyText::format($order->grandTotal),
            'courier' => $event->courier,
            'tracking_number' => $number,
            'tracking_url' => $event->trackingUrl ?: $number,
        ];

        $this->notify->send($notification, $order->customerPhone, $variables, $order->customerId, 'shipment:'.$event->shipmentId);
        $this->inbox->handle($notification, $order->customerId, $event->orderPublicId, $variables, 'shipment:'.$event->shipmentId);
    }
}
