<?php

namespace App\Modules\Payments\Events;

use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/** A refund reached `completed` (recorded manually, or confirmed by the gateway). After commit. */
final class RefundCompleted implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(
        public readonly int $refundId,
        public readonly string $refundPublicId,
        public readonly int $orderId,
        public readonly ?int $returnId,
        /** Poisha. */
        public readonly int $amount,
        public readonly ?int $staffId,
    ) {}
}
