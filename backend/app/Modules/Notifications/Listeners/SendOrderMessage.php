<?php

namespace App\Modules\Notifications\Listeners;

use App\Modules\Notifications\Actions\WriteInboxEntry;
use App\Modules\Notifications\Contracts\Notify;
use App\Modules\Notifications\Support\MoneyText;
use App\Modules\Notifications\Support\NotificationEvents;
use App\Modules\Orders\Contracts\OrderNotificationReader;
use App\Modules\Orders\Events\OrderCancelled;
use App\Modules\Orders\Events\OrderConfirmed;
use App\Modules\Orders\Events\OrderPlaced;
use Illuminate\Contracts\Queue\ShouldQueue;

/**
 * NTF-03: customer SMS for the order's own lifecycle. Queued after commit, on the `notifications` queue. The events
 * carry ids; the order facts are read through Orders' OrderNotificationReader. Dedupe scope is `order:<id>`, so a
 * replayed event (retry, redelivery, a second dispatch) queues nothing.
 */
class SendOrderMessage implements ShouldQueue
{
    public bool $afterCommit = true;

    public string $queue = 'notifications';

    public function __construct(private Notify $notify, private OrderNotificationReader $orders, private WriteInboxEntry $inbox) {}

    public function onPlaced(OrderPlaced $event): void
    {
        $this->send(NotificationEvents::ORDER_PLACED, $event->orderId, $event->orderPublicId);
    }

    public function onConfirmed(OrderConfirmed $event): void
    {
        $this->send(NotificationEvents::ORDER_CONFIRMED, $event->orderId, $event->orderPublicId);
    }

    public function onCancelled(OrderCancelled $event): void
    {
        $this->send(NotificationEvents::ORDER_CANCELLED, $event->orderId, $event->orderPublicId);
    }

    private function send(string $notification, int $orderId, string $orderPublicId): void
    {
        $order = $this->orders->find($orderId);
        if ($order === null) {
            return;
        }

        $variables = [
            'name' => $order->customerName,
            'order_number' => $order->orderNumber,
            'total' => MoneyText::format($order->grandTotal),
        ];

        $this->notify->send($notification, $order->customerPhone, $variables, $order->customerId, "order:{$orderId}");
        $this->inbox->handle($notification, $order->customerId, $orderPublicId, $variables, "order:{$orderId}");
    }
}
