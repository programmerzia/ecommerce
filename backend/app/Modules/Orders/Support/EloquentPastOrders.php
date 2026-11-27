<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Orders\Contracts\PastOrders;
use App\Modules\Orders\Models\Order;

class EloquentPastOrders implements PastOrders
{
    public function hasOrdered(?int $customerId, ?string $phone): bool
    {
        if ($customerId === null && ($phone === null || $phone === '')) {
            return false;
        }

        return Order::query()->where('status', '!=', OrderStatus::Cancelled->value)
            ->where(function ($q) use ($customerId, $phone) {
                if ($customerId !== null) {
                    $q->orWhere('customer_id', $customerId);
                }
                if ($phone !== null && $phone !== '') {
                    $q->orWhere('customer_phone', $phone);
                }
            })->exists();
    }
}
