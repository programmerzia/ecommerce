<?php

namespace App\Modules\Shipping\Contracts;

final readonly class BookedParcel
{
    public function __construct(
        /** The courier's display name (for `manual`, the real courier staff booked with). */
        public string $courierName,
        public string $consignmentId,
        public ?string $trackingUrl,
        public ShipmentStatus $status = ShipmentStatus::Pending,
    ) {}
}
