<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;

final readonly class OrderNotificationFacts
{
    public function __construct(
        public int $orderId,
        public string $orderNumber,
        public ?int $customerId,
        public string $customerName,
        /** Normalized 8801XXXXXXXXX. */
        public string $customerPhone,
        public Money $grandTotal,
    ) {}
}
