<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\OrderReturnSource;
use App\Modules\Orders\Contracts\ReturnableItem;
use App\Modules\Orders\Contracts\ReturnableOrder;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Platform\Support\BdPhone;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use LogicException;

/** OrderReturnSource: see the contract. */
class EloquentOrderReturnSource implements OrderReturnSource
{
    private const COLUMNS = [
        'id', 'public_id', 'order_number', 'status', 'customer_id', 'customer_name', 'customer_phone', 'payment_method',
        'delivery_charge', 'grand_total', 'tax_inclusive',
    ];

    public function find(string $orderPublicId, bool $lock = false): ?ReturnableOrder
    {
        return $this->first(Order::query()->where('public_id', $orderPublicId), $lock);
    }

    public function findById(int $orderId, bool $lock = false): ?ReturnableOrder
    {
        return $this->first(Order::query()->whereKey($orderId), $lock);
    }

    public function findByProof(string $orderNumber, string $phone, bool $lock = false): ?ReturnableOrder
    {
        $normalised = BdPhone::normalize($phone);
        if ($normalised === null) {
            return null;
        }

        return $this->first(Order::query()->where('order_number', strtoupper(trim($orderNumber)))->where('customer_phone', $normalised), $lock);
    }

    public function recordReturned(int $orderId, int $orderItemId, int $quantity): void
    {
        if ($quantity <= 0) {
            return;
        }

        $affected = DB::table('order_items')->where('id', $orderItemId)->where('order_id', $orderId)
            ->whereRaw('returned_quantity + ? <= quantity', [$quantity])
            ->update(['returned_quantity' => DB::raw('returned_quantity + '.(int) $quantity), 'updated_at' => now()]);

        if ($affected !== 1) {
            throw new LogicException("Order item {$orderItemId} cannot take {$quantity} more returned units.");
        }
    }

    private function first(Builder $query, bool $lock): ?ReturnableOrder
    {
        if ($lock) {
            $query->lockForUpdate();
        }
        $order = $query->first(self::COLUMNS);
        if ($order === null) {
            return null;
        }

        $items = OrderItem::query()->where('order_id', $order->id)->orderBy('id')->get([
            'id', 'product_id', 'variant_id', 'sku', 'name_en', 'name_bn', 'variant_label_en', 'variant_label_bn', 'image_path',
            'quantity', 'returned_quantity', 'unit_price', 'line_total', 'discount_amount', 'tax_amount',
        ])->map(fn (OrderItem $i) => new ReturnableItem(
            id: $i->id,
            productId: $i->product_id,
            variantId: $i->variant_id,
            sku: $i->sku,
            nameEn: $i->name_en,
            nameBn: $i->name_bn,
            variantLabelEn: $i->variant_label_en,
            variantLabelBn: $i->variant_label_bn,
            imagePath: $i->image_path,
            quantity: (int) $i->quantity,
            returnedQuantity: (int) $i->returned_quantity,
            unitPrice: $i->unit_price,
            lineTotal: $i->line_total,
            discountAmount: $i->discount_amount,
            taxAmount: $i->tax_amount,
        ))->all();

        return new ReturnableOrder(
            id: $order->id,
            publicId: $order->public_id,
            orderNumber: $order->order_number,
            status: $order->status,
            customerId: $order->customer_id,
            customerName: $order->customer_name,
            customerPhone: $order->customer_phone,
            paymentMethod: $order->payment_method,
            deliveryCharge: $order->delivery_charge,
            grandTotal: $order->grand_total,
            taxInclusive: (bool) $order->tax_inclusive,
            items: array_values($items),
        );
    }
}
