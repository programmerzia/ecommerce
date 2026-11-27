<?php

namespace App\Modules\Payments\Contracts;

/** A normalised browser return or server notification. A hint: only query() confirms a payment. */
final readonly class GatewayNotice
{
    /** @param  array<string, mixed>  $payload */
    public function __construct(
        /** Unique per provider event; the inbox key (`payment_callback_events.event_key`). */
        public string $eventKey,
        public string $providerReference,
        public ?string $providerTransactionId,
        public bool $signatureValid,
        public array $payload,
    ) {}
}
