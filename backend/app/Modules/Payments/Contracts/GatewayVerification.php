<?php

namespace App\Modules\Payments\Contracts;

use App\Platform\Money\Money;

/** The provider's answer to query(): paid only with a transaction id, the amount and the currency. */
final readonly class GatewayVerification
{
    /** @param  array<string, mixed>  $responsePayload  secrets stripped */
    public function __construct(
        /** Paid, Failed, or Processing/Initiated while the provider does not know yet. */
        public PaymentStatus $status,
        public ?string $providerTransactionId = null,
        public ?Money $amount = null,
        public ?string $currency = null,
        public array $responsePayload = [],
    ) {}
}
