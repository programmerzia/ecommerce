<?php

namespace App\Modules\Orders\Contracts;

/**
 * PUBLIC CONTRACT of the Orders module: the cash-on-delivery phone blocklist (ORD-07), asked by Checkout before it
 * places a COD order. Phones are canonical (`8801XXXXXXXXX`); anything else is never blocked.
 */
interface PhoneBlocklist
{
    /** True when any of the phones is on the blocklist. One query. */
    public function blocksAny(string ...$phones): bool;
}
