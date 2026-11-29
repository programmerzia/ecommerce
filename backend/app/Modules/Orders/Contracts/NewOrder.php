<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;

/** Everything a new order freezes. Built by Checkout from its quote; plain data. */
final readonly class NewOrder
{
    /**
     * @param  list<NewOrderItem>  $items
     */
    public function __construct(
        /** Chosen by the caller before the order exists (stock is reserved under it first). A ULID. */
        public string $publicId,
        public ?int $customerId,
        public string $customerName,
        /** Normalised `8801XXXXXXXXX`. */
        public string $customerPhone,
        public ?string $customerEmail,
        public OrderStatus $status,
        public string $paymentMethod,
        public Money $subtotal,
        public Money $discountTotal,
        public Money $deliveryCharge,
        public Money $taxTotal,
        public Money $grandTotal,
        public ?string $couponCode,
        public string $deliveryZoneCode,
        public string $channel,
        public ?string $customerNote,
        public NewOrderAddress $address,
        public array $items,
        public Actor $actor,
        /** `EnsureIdempotency::fingerprint()` of the placing request; unique per order. Null for orders not placed over HTTP. */
        public ?string $idempotencyKeyHash = null,
        /** The VAT mode and rate the quote used, frozen on the order (an invoice never reads the live setting). */
        public bool $taxInclusive = false,
        public int $vatRateBp = 0,
    ) {}
}
