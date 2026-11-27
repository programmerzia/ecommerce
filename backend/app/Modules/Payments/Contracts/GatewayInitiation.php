<?php

namespace App\Modules\Payments\Contracts;

use Carbon\CarbonInterface;

/** A driver's answer to initiate(). `createsAttempt` is false for COD (nothing is sent to a provider). */
final readonly class GatewayInitiation
{
    /** @param  array<string, mixed>  $requestPayload  what was sent, secrets stripped */
    public function __construct(
        public PaymentStatus $status,
        public bool $createsAttempt,
        public ?string $redirectUrl = null,
        public ?string $providerReference = null,
        public array $requestPayload = [],
        public ?CarbonInterface $expiresAt = null,
    ) {}
}
