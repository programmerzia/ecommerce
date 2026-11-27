<?php

namespace App\Modules\Orders\Contracts;

/** PUBLIC CONTRACT: the order facts a customer message needs (Notifications). Read-only. */
interface OrderNotificationReader
{
    public function find(int $orderId): ?OrderNotificationFacts;
}
