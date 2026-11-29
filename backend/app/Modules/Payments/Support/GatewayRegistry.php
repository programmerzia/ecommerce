<?php

namespace App\Modules\Payments\Support;

use App\Modules\Payments\Contracts\PaymentGateway;
use App\Modules\Payments\Contracts\PaymentMethodOption;
use App\Modules\Payments\Gateways\CashOnDeliveryGateway;
use Illuminate\Contracts\Container\Container;

/** Payment methods from config/payments.php joined with the drivers that exist. Add a provider driver to DRIVERS. */
class GatewayRegistry
{
    /** @var array<string, class-string<PaymentGateway>> provider => driver */
    public const DRIVERS = [
        CashOnDeliveryGateway::PROVIDER => CashOnDeliveryGateway::class,
    ];

    public function __construct(private Container $app) {}

    /** @return list<PaymentMethodOption> */
    public function methods(): array
    {
        $out = [];
        foreach ((array) config('payments.methods') as $code => $m) {
            $provider = $m['provider'] ?? null;
            $out[] = new PaymentMethodOption(
                code: (string) $code,
                nameEn: (string) $m['name_en'],
                nameBn: (string) $m['name_bn'],
                provider: $provider,
                enabled: (bool) ($m['enabled'] ?? false) && $provider !== null && isset(self::DRIVERS[$provider]),
                online: (bool) ($m['online'] ?? true),
            );
        }

        return $out;
    }

    public function method(string $code): ?PaymentMethodOption
    {
        foreach ($this->methods() as $method) {
            if ($method->code === $code) {
                return $method;
            }
        }

        return null;
    }

    public function hasDriver(string $provider): bool
    {
        return isset(self::DRIVERS[$provider]);
    }

    public function driver(string $provider): PaymentGateway
    {
        return $this->app->make(self::DRIVERS[$provider]);
    }
}
