<?php

namespace App\Modules\Shipping\Contracts;

use Carbon\CarbonInterface;

final readonly class TrackingUpdate
{
    public function __construct(
        public string $courierStatusRaw,
        public ?string $message,
        public CarbonInterface $occurredAt,
    ) {}
}
