<?php

namespace App\Modules\Shipping\Events;

use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * The payload every shipment event carries (ids, plain strings and poisha only), dispatched after commit,
 * never for a rolled-back transition. Listeners: Payments (COD collection, PAY-09), Orders (completion,
 * SHP-07), Notifications (NTF-03).
 */
abstract class ShipmentEvent implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(
        public readonly int $orderId,
        public readonly string $orderPublicId,
        public readonly string $orderNumber,
        public readonly int $shipmentId,
        public readonly string $shipmentPublicId,
        /** Courier driver code, e.g. `manual`. */
        public readonly string $courierCode,
        /** Courier display name, e.g. "Steadfast". */
        public readonly string $courier,
        /** The consignment id. */
        public readonly string $trackingNumber,
        public readonly ?string $trackingUrl,
        /** Status before this change; null when the shipment was just created. */
        public readonly ?string $fromStatus,
        public readonly string $status,
        /** What the courier collects from the customer, in poisha. */
        public readonly int $codAmount,
        /** `customer`, `staff` or `system` (Orders\Contracts\Actor). */
        public readonly string $actorType,
        public readonly ?int $actorId,
    ) {}
}
