<?php

namespace App\Modules\Orders\Contracts;

/**
 * PUBLIC CONTRACT: appends a row to an order's `order_status_history` for a machine other than the order
 * itself (Payments for `payment`, later Shipping for `shipment` and Returns for `return`). Orders owns the
 * table, so other modules write it only through this, inside their own transaction. The timeline and
 * display_status are built from these rows.
 */
interface OrderHistory
{
    public const MACHINE_ORDER = 'order';

    public const MACHINE_PAYMENT = 'payment';

    public const MACHINE_SHIPMENT = 'shipment';

    public const MACHINE_RETURN = 'return';

    public function record(int $orderId, string $machine, ?string $fromStatus, string $toStatus, Actor $actor, ?string $note = null): void;
}
