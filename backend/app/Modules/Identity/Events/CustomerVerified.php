<?php

namespace App\Modules\Identity\Events;

use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * A customer proved ownership of their phone with an OTP (every successful sign-in, new account or not).
 * After commit. Orders links the guest orders placed with that phone to the account (ORD-09).
 */
final class CustomerVerified implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(
        public readonly int $customerId,
        /** Canonical `8801XXXXXXXXX`. */
        public readonly string $phone,
    ) {}
}
