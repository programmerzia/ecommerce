<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;

/** An order as Returns sees it (RET-01): owner, totals, VAT mode and frozen lines. Read-only. */
final readonly class ReturnableOrder
{
    /** @param  list<ReturnableItem>  $items */
    public function __construct(
        public int $id,
        public string $publicId,
        public string $orderNumber,
        public OrderStatus $status,
        public ?int $customerId,
        public string $customerName,
        /** Normalised `8801XXXXXXXXX`. */
        public string $customerPhone,
        public string $paymentMethod,
        public Money $deliveryCharge,
        public Money $grandTotal,
        public bool $taxInclusive,
        public array $items,
    ) {}

    public function item(int $orderItemId): ?ReturnableItem
    {
        foreach ($this->items as $item) {
            if ($item->id === $orderItemId) {
                return $item;
            }
        }

        return null;
    }
}
