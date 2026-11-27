<?php

namespace App\Modules\Shipping\Support;

use App\Modules\Shipping\Contracts\DeliveryStatistics;
use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Modules\Shipping\Models\Shipment;
use DateTimeInterface;

class EloquentDeliveryStatistics implements DeliveryStatistics
{
    public function performance(DateTimeInterface $since): array
    {
        $delivered = ShipmentStatus::Delivered->value;
        $returned = ShipmentStatus::ReturnedToMerchant->value;

        $window = Shipment::query()->toBase()
            ->selectRaw('sum(status = ? and delivered_at >= ?) as delivered, sum(status = ? and returned_at >= ?) as returned, '
                .'avg(case when status = ? and delivered_at >= ? then timestampdiff(second, booked_at, delivered_at) end) as avg_seconds',
                [$delivered, $since, $returned, $since, $delivered, $since])
            ->first();

        $deliveredCount = (int) $window->delivered;
        $returnedCount = (int) $window->returned;

        return [
            'delivered_orders' => (int) Shipment::query()->where('status', $delivered)->distinct()->count('order_id'),
            'delivered' => $deliveredCount,
            'returned' => $returnedCount,
            'in_flight' => Shipment::query()->whereIn('status', [
                ShipmentStatus::PickedUp->value, ShipmentStatus::InTransit->value, ShipmentStatus::OutForDelivery->value, ShipmentStatus::DeliveryFailed->value,
            ])->count(),
            'success_bp' => $deliveredCount + $returnedCount === 0 ? null : intdiv($deliveredCount * 10000, $deliveredCount + $returnedCount),
            'average_hours' => $window->avg_seconds === null ? null : intdiv((int) round((float) $window->avg_seconds), 3600),
        ];
    }
}
