<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\OrderLookup;
use App\Modules\Orders\Models\Order;

class EloquentOrderLookup implements OrderLookup
{
    public function idForAsker(string $orderPublicId, ?int $customerId, ?string $phone): ?int
    {
        if ($customerId === null && ($phone === null || $phone === '')) {
            return null;
        }

        $id = Order::query()->where('public_id', $orderPublicId)
            ->where(function ($q) use ($customerId, $phone) {
                if ($customerId !== null) {
                    $q->orWhere('customer_id', $customerId);
                }
                if ($phone !== null && $phone !== '') {
                    $q->orWhere('customer_phone', $phone);
                }
            })->value('id');

        return $id === null ? null : (int) $id;
    }
}
