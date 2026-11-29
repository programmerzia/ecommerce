<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;

/** One order as other modules' admin lists show it: enough to label a row, nothing more. */
final readonly class OrderReference
{
    public function __construct(
        public int $id,
        public string $publicId,
        public string $orderNumber,
        public OrderStatus $status,
        public string $customerName,
        /** Normalised `8801XXXXXXXXX`. */
        public string $customerPhone,
        public string $deliveryZoneCode,
        public Money $grandTotal,
    ) {}
}
