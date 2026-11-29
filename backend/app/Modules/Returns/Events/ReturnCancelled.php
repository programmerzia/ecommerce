<?php

namespace App\Modules\Returns\Events;

use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/** A return moved to `cancelled` (RET-01..03). Dispatched after commit. */
final class ReturnCancelled implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(
        public readonly int $returnId,
        public readonly string $returnPublicId,
        public readonly string $returnNumber,
        public readonly int $orderId,
        public readonly ?int $customerId,
        public readonly string $customerPhone,
        /** Poisha: the refund the return is worth (refunded amount for ReturnRefunded). */
        public readonly int $amount,
    ) {}
}
