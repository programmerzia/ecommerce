<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;

final readonly class FulfilmentOrder
{
    /**
     * @param  list<FulfilmentItem>  $items
     */
    public function __construct(
        public int $id,
        public string $publicId,
        public string $orderNumber,
        public OrderStatus $status,
        public string $paymentMethod,
        public Money $grandTotal,
        public ?int $customerId,
        /** Normalised `8801XXXXXXXXX`. */
        public string $customerPhone,
        public array $items,
    ) {}

    /** @return list<int> */
    public function vendorOrderIds(): array
    {
        return array_values(array_unique(array_map(fn (FulfilmentItem $i) => $i->vendorOrderId, $this->items)));
    }
}
