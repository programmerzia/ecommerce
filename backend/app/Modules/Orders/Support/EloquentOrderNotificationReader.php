<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\OrderNotificationFacts;
use App\Modules\Orders\Contracts\OrderNotificationReader;
use App\Modules\Orders\Models\Order;

class EloquentOrderNotificationReader implements OrderNotificationReader
{
    public function find(int $orderId): ?OrderNotificationFacts
    {
        $order = Order::query()
            ->select(['id', 'order_number', 'customer_id', 'customer_name', 'customer_phone', 'grand_total'])
            ->find($orderId);

        return $order === null ? null : new OrderNotificationFacts(
            $order->id, $order->order_number, $order->customer_id, $order->customer_name, $order->customer_phone, $order->grand_total,
        );
    }
}
