<?php

namespace App\Modules\Payments\Contracts;

use App\Modules\Orders\Contracts\Actor;
use App\Platform\Money\Money;

/** What is to be paid, for which order. Built by Checkout at place-order. */
final readonly class PaymentIntent
{
    public function __construct(
        /** Chosen by the caller (a ULID); becomes `payments.public_id`. */
        public string $paymentPublicId,
        public int $orderId,
        public string $orderPublicId,
        public string $orderNumber,
        /** `cod`, `bkash`, `nagad`, `card`. */
        public string $method,
        public Money $amount,
        public string $customerPhone,
        public Actor $actor,
    ) {}
}
