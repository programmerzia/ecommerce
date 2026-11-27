<?php

namespace App\Modules\Payments\Contracts;

use App\Platform\Money\Money;

final readonly class StartedPayment
{
    public function __construct(
        public int $id,
        public string $publicId,
        public string $method,
        public PaymentStatus $status,
        public Money $amount,
        /** The gateway page for online methods; null for COD. */
        public ?string $redirectUrl,
    ) {}
}
