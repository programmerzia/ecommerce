<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\DeliveredItem;
use App\Modules\Orders\Contracts\DeliveredOrderItems;
use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Orders\Models\OrderItem;
use Illuminate\Support\Carbon;

class EloquentDeliveredOrderItems implements DeliveredOrderItems
{
    public function find(int $customerId, int $orderItemId): ?DeliveredItem
    {
        $row = $this->query($customerId)->where('order_items.id', $orderItemId)->first();

        return $row === null ? null : $this->item($row);
    }

    public function forCustomer(int $customerId): array
    {
        return $this->query($customerId)->orderByDesc('orders.placed_at')->orderBy('order_items.id')->get()
            ->map(fn ($row) => $this->item($row))->all();
    }

    private function query(int $customerId)
    {
        return OrderItem::query()->toBase()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.customer_id', $customerId)
            ->where('orders.status', OrderStatus::Completed->value)
            ->select(['order_items.id', 'order_items.order_id', 'orders.order_number', 'order_items.product_id', 'order_items.name_en',
                'order_items.name_bn', 'order_items.variant_label_en', 'order_items.variant_label_bn', 'order_items.image_path', 'orders.placed_at']);
    }

    private function item(object $row): DeliveredItem
    {
        return new DeliveredItem(
            orderItemId: (int) $row->id,
            orderId: (int) $row->order_id,
            orderNumber: $row->order_number,
            productId: (int) $row->product_id,
            nameEn: $row->name_en,
            nameBn: $row->name_bn,
            variantLabelEn: $row->variant_label_en,
            variantLabelBn: $row->variant_label_bn,
            imagePath: $row->image_path,
            placedAt: Carbon::parse($row->placed_at, 'UTC'),
        );
    }
}
