<?php

namespace App\Modules\Shipping\Contracts;

use App\Platform\Money\Money;

/**
 * What a driver needs to book a parcel. The `manual*` fields carry what staff copied from the courier's own
 * panel (SHP-11); an API driver ignores them and books from the order and address.
 */
final readonly class ParcelRequest
{
    public function __construct(
        public string $shipmentPublicId,
        public string $orderNumber,
        public Money $codAmount,
        public ?int $weightGrams,
        public ?string $manualCourierName = null,
        public ?string $manualConsignmentId = null,
        public ?string $manualTrackingUrl = null,
    ) {}
}
