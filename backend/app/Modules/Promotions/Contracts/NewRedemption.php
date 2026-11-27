<?php

namespace App\Modules\Promotions\Contracts;

use App\Platform\Money\Money;

/** What place-order records when an order used a coupon. Plain data. */
final readonly class NewRedemption
{
    public function __construct(
        public string $couponCode,
        public int $orderId,
        public ?int $customerId,
        /** Normalised `8801XXXXXXXXX` (the order's customer phone). */
        public string $phone,
        /** The item discount frozen on the order (`orders.discount_total`). */
        public Money $discountAmount,
        /** The delivery fee the coupon waived (0 unless a free_delivery coupon made delivery free). */
        public Money $deliveryDiscount,
    ) {}
}
