<?php

namespace App\Modules\Orders\Events;

use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/** The order moved to `cancelled`. After commit. Payments refunds a paid order on it (PAY-05). */
final class OrderCancelled implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(
        public readonly int $orderId,
        public readonly string $orderPublicId,
        public readonly string $fromStatus,
        public readonly ?string $reason,
    ) {}
}
