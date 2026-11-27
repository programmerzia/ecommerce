<?php

namespace App\Modules\Checkout\Support;

use App\Modules\Payments\Contracts\PaymentMethodOption;

/** A payment method as offered for one basket and address. `reason` is null when available. */
final readonly class MethodAvailability
{
    public const METHOD_DISABLED = 'method_disabled';

    public function __construct(public PaymentMethodOption $method, public bool $available, public ?string $reason) {}
}
