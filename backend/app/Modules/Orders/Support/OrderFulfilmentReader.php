<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\FulfilmentItem;
use App\Modules\Orders\Contracts\FulfilmentOrder;
use App\Modules\Orders\Contracts\OrderFulfilment;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;

/** OrderFulfilment: see the contract. */
class OrderFulfilmentReader implements OrderFulfilment
{
    private const COLUMNS = ['id', 'public_id', 'order_number', 'status', 'payment_method', 'grand_total', 'customer_id', 'customer_phone'];

    public function find(string $orderPublicId, bool $lock = false): ?FulfilmentOrder
    {
        $query = Order::query()->where('public_id', $orderPublicId);
        if ($lock) {
            $query->lockForUpdate();
        }

        return $this->build($query->first(self::COLUMNS));
    }

    public function findById(int $orderId, bool $lock = false): ?FulfilmentOrder
    {
        $query = Order::query()->whereKey($orderId);
        if ($lock) {
            $query->lockForUpdate();
        }

        return $this->build($query->first(self::COLUMNS));
    }

    private function build(?Order $order): ?FulfilmentOrder
    {
        if ($order === null) {
            return null;
        }

        $items = OrderItem::query()->where('order_id', $order->id)->orderBy('id')
            ->get(['id', 'vendor_order_id', 'variant_id', 'sku', 'quantity'])
            ->map(fn (OrderItem $i) => new FulfilmentItem($i->id, $i->vendor_order_id, $i->variant_id, $i->sku, $i->quantity))
            ->all();

        return new FulfilmentOrder(
            id: $order->id,
            publicId: $order->public_id,
            orderNumber: $order->order_number,
            status: $order->status,
            paymentMethod: $order->payment_method,
            grandTotal: $order->grand_total,
            customerId: $order->customer_id,
            customerPhone: $order->customer_phone,
            items: array_values($items),
        );
    }
}
