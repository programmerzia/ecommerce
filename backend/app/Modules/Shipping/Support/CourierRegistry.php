<?php

namespace App\Modules\Shipping\Support;

use App\Modules\Shipping\Contracts\CourierGateway;
use App\Modules\Shipping\Models\Courier;

/** Resolves a courier code to its driver (config `shipping.drivers`) and its enabled `couriers` row. */
class CourierRegistry
{
    /** @return list<string> codes that have a driver and an enabled `couriers` row */
    public function available(): array
    {
        $codes = array_keys((array) config('shipping.drivers', []));

        return $codes === [] ? [] : Courier::query()->whereIn('code', $codes)->where('is_enabled', true)->orderBy('id')->pluck('code')->all();
    }

    public function driver(string $code): ?CourierGateway
    {
        $class = config('shipping.drivers.'.$code);

        return $class === null ? null : app($class);
    }

    public function courier(string $code): ?Courier
    {
        return Courier::query()->where('code', $code)->where('is_enabled', true)->first(['id', 'code', 'name']);
    }
}
