<?php

namespace App\Modules\Payments\Contracts;

use App\Platform\Money\Money;

final readonly class GatewayRefundRequest
{
    public function __construct(
        public string $refundPublicId,
        public string $providerReference,
        public ?string $providerTransactionId,
        public Money $amount,
        public ?string $reason = null,
    ) {}
}
