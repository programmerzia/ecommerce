<?php

namespace App\Modules\Orders\Events;

use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/** The order moved to `confirmed` (staff, OTP or verified payment). After commit. */
final class OrderConfirmed implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(
        public readonly int $orderId,
        public readonly string $orderPublicId,
        public readonly string $fromStatus,
    ) {}
}
