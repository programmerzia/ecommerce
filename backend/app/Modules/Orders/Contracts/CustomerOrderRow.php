<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;
use Carbon\CarbonInterface;

/** One line of a customer's order history, as Identity's admin screens show it. */
final class CustomerOrderRow
{
    public function __construct(
        public readonly string $id,                  // the order's public id (ULID)
        public readonly string $orderNumber,
        public readonly OrderStatus $status,
        public readonly string $paymentMethod,
        public readonly Money $grandTotal,
        public readonly CarbonInterface $placedAt,
    ) {}
}
