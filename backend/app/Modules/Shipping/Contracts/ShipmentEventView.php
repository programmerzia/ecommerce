<?php

namespace App\Modules\Shipping\Contracts;

use Carbon\CarbonInterface;

final readonly class ShipmentEventView
{
    public function __construct(
        public ShipmentStatus $status,
        /** Internal (staff note or courier text). Never in a customer response. */
        public ?string $message,
        public ?string $courierStatusRaw,
        public CarbonInterface $occurredAt,
    ) {}
}
