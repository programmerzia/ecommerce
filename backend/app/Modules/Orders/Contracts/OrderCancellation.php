<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Http\ApiException;

/**
 * PUBLIC CONTRACT: cancels an order before dispatch (ORD-05, guarded by Shipping since SHP-11) and, for the reservation sweep, an unpaid one (INV-04).
 *
 * One transaction: lock the order row, move it to `cancelled` through OrderLifecycle (history, audit,
 * `OrderCancelled` after commit), give the stock back through Inventory, give a coupon use back through
 * Promotions (`CouponRedemptions::release`, PRM-03), and cancel the payment through Payments
 * when it is still pending or initiated (COD, or an online payment not yet paid). A paid payment is left for the
 * refund flow (PAY-05), which listens to `OrderCancelled`.
 *
 * Idempotent: cancelling a cancelled order does nothing and returns false. Concurrent calls serialise on the
 * order row, so stock and the coupon use come back exactly once.
 */
interface OrderCancellation
{
    /**
     * @return bool true when this call cancelled the order, false when it was already cancelled
     *
     * A shipment not yet picked up is cancelled with the order (through Shipping's OrderShipments); once a parcel
     * has been handed to the courier the order can no longer be cancelled.
     *
     * @throws ApiException NOT_FOUND (404); ORDER_NOT_CANCELLABLE (409) the order is completed, or a shipment has been picked up (`errors.reason = dispatched`)
     */
    public function cancel(string $orderPublicId, Actor $actor, string $reason): bool;

    /**
     * The payment window ran out: cancels only an order still in `pending_payment` (its reservation is marked
     * `expired`, not `released`). An order that is already cancelled, or has moved on (paid), is left alone.
     *
     * @return bool true when this call cancelled the order
     *
     * @throws ApiException NOT_FOUND (404)
     */
    public function cancelIfUnpaid(string $orderPublicId, string $reason): bool;
}
