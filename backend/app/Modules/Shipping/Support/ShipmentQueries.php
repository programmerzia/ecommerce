<?php

namespace App\Modules\Shipping\Support;

use App\Modules\Orders\Contracts\OrderFulfilment;
use App\Modules\Shipping\Contracts\OrderShipments;
use App\Modules\Shipping\Models\Shipment;
use App\Platform\Http\ApiException;

/** Reads of one shipment for the admin API. */
class ShipmentQueries
{
    public function __construct(private OrderShipments $shipments, private OrderFulfilment $orders) {}

    /** @throws ApiException NOT_FOUND */
    public function detail(string $publicId): ShipmentDetail
    {
        $orderId = Shipment::query()->where('public_id', $publicId)->value('order_id');
        $order = $orderId === null ? null : $this->orders->findById($orderId);
        if ($order === null) {
            throw new ApiException('NOT_FOUND', __('Shipment not found.'), 404);
        }

        $view = collect($this->shipments->forOrders([$order->id])[$order->id] ?? [])->firstWhere('publicId', $publicId);

        return new ShipmentDetail($view, $order);
    }
}
