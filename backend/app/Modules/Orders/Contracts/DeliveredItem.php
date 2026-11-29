<?php

namespace App\Modules\Orders\Contracts;

use Carbon\CarbonInterface;

/** One delivered order line, as Engagement's review screens need it: what was bought, frozen at order time. */
final readonly class DeliveredItem
{
    public function __construct(
        public int $orderItemId,
        public int $orderId,
        public string $orderNumber,
        public int $productId,
        public string $nameEn,
        public string $nameBn,
        public string $variantLabelEn,
        public string $variantLabelBn,
        public ?string $imagePath,
        public CarbonInterface $placedAt,
    ) {}
}
