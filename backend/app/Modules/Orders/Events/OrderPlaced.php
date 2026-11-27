<?php

namespace App\Modules\Orders\Events;

use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * An order was placed and committed. Dispatched after the place-order transaction commits (never for a
 * rolled-back order). Listeners with side effects (SMS, admin alert, COD risk check) must be queued.
 */
final class OrderPlaced implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(
        public readonly int $orderId,
        public readonly string $orderPublicId,
        public readonly string $orderNumber,
        public readonly string $status,
        public readonly string $paymentMethod,
        /** Poisha. */
        public readonly int $grandTotal,
        public readonly ?int $customerId,
        public readonly string $customerPhone,
    ) {}
}
