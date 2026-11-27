<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;
use Carbon\CarbonInterface;

final readonly class PlacedOrder
{
    public function __construct(
        public int $id,
        public string $publicId,
        public string $orderNumber,
        public OrderStatus $status,
        /** One of the 12 customer-facing labels (APP_FLOW §7.5). */
        public string $displayStatus,
        public Money $grandTotal,
        public CarbonInterface $placedAt,
    ) {}
}
