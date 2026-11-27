<?php

namespace App\Modules\Payments\Contracts;

/**
 * A payment method the store knows. `enabled` = switched on in config/payments.php AND a driver exists for
 * its provider. Whether COD fits a particular basket and address is Checkout's question, not this one.
 */
final readonly class PaymentMethodOption
{
    public function __construct(
        public string $code,
        public string $nameEn,
        public string $nameBn,
        public ?string $provider,
        public bool $enabled,
        public bool $online,
    ) {}
}
