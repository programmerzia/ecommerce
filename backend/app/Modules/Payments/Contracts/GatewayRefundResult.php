<?php

namespace App\Modules\Payments\Contracts;

/** `status` is one of the refund statuses: processing, completed, failed. */
final readonly class GatewayRefundResult
{
    /** @param  array<string, mixed>  $responsePayload */
    public function __construct(
        public string $status,
        public ?string $providerRefundId = null,
        public array $responsePayload = [],
    ) {}
}
