<?php

namespace App\Modules\Shipping\Couriers;

use App\Modules\Shipping\Contracts\BookedParcel;
use App\Modules\Shipping\Contracts\CourierGateway;
use App\Modules\Shipping\Contracts\ParcelRequest;
use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Modules\Shipping\Contracts\TrackingUpdate;
use InvalidArgumentException;

/**
 * SHP-11, the launch path: staff book the parcel in the courier's own panel and record it here. Nothing is
 * sent anywhere: the booking is what staff typed, a cancellation is done in the courier's panel, tracking is
 * recorded by hand through the admin transition endpoints, and the raw statuses are our own.
 */
class ManualCourier implements CourierGateway
{
    public const CODE = 'manual';

    public function code(): string
    {
        return self::CODE;
    }

    public function createParcel(ParcelRequest $request): BookedParcel
    {
        if ($request->manualCourierName === null || $request->manualConsignmentId === null) {
            throw new InvalidArgumentException('A manual shipment needs the courier name and consignment id.');
        }

        return new BookedParcel($request->manualCourierName, $request->manualConsignmentId, $request->manualTrackingUrl, ShipmentStatus::Pending);
    }

    public function cancelParcel(string $consignmentId): void
    {
        // Cancelled in the courier's panel by staff; nothing to call.
    }

    public function track(string $consignmentId): ?TrackingUpdate
    {
        return null;
    }

    public function mapStatus(string $courierStatus): ?ShipmentStatus
    {
        return ShipmentStatus::tryFrom($courierStatus);
    }
}
