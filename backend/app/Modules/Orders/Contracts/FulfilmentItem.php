<?php

namespace App\Modules\Orders\Contracts;

final readonly class FulfilmentItem
{
    public function __construct(
        public int $orderItemId,
        public int $vendorOrderId,
        public int $variantId,
        public string $sku,
        public int $quantity,
    ) {}
}
