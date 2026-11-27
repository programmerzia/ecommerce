<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderCancellation;
use App\Modules\Orders\Contracts\OrderLifecycle;
use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Contracts\OrderPayments;
use App\Modules\Payments\Contracts\PaymentStatus;
use App\Modules\Promotions\Contracts\CouponRedemptions;
use App\Modules\Shipping\Contracts\OrderShipments;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/**
 * ORD-05: the one cancellation path, used by the customer, the guest (order number + phone), the admin and the
 * reservation sweep. See the OrderCancellation contract.
 *
 *   BEGIN
 *     lock the order row                       (a second cancel waits, then sees `cancelled` and does nothing)
 *     OrderShipments: lock the shipment rows; a parcel picked up (or later) -> ORDER_NOT_CANCELLABLE
 *     OrderLifecycle: -> cancelled             (history, audit, OrderCancelled after commit)
 *     OrderShipments: cancel every shipment not yet picked up
 *     StockLedger: expire (sweep) / release    (every active reservation of the order, once)
 *     CouponRedemptions: give the coupon use back (claims the redemption row, so once)
 *     OrderPayments: pending|initiated -> cancelled
 *   COMMIT
 *
 * Ownership and the guest proof are checked by the callers (OrderLookup) before they get here.
 */
class CancelOrder implements OrderCancellation
{
    private const ATTEMPTS = 3;

    /** @var list<OrderStatus> statuses from which an order can still be cancelled (before dispatch) */
    private const CANCELLABLE = [OrderStatus::PendingPayment, OrderStatus::PendingConfirmation, OrderStatus::Confirmed, OrderStatus::Processing];

    public function __construct(
        private OrderLifecycle $lifecycle,
        private StockLedger $stock,
        private OrderPayments $payments,
        private OrderShipments $shipments,
        private CouponRedemptions $coupons,
    ) {}

    public static function isCancellable(OrderStatus $status): bool
    {
        return in_array($status, self::CANCELLABLE, true);
    }

    public function cancel(string $orderPublicId, Actor $actor, string $reason): bool
    {
        return $this->run($orderPublicId, $actor, $reason, paymentWindowExpired: false);
    }

    public function cancelIfUnpaid(string $orderPublicId, string $reason): bool
    {
        return $this->run($orderPublicId, Actor::system(), $reason, paymentWindowExpired: true);
    }

    private function run(string $orderPublicId, Actor $actor, string $reason, bool $paymentWindowExpired): bool
    {
        return DB::transaction(function () use ($orderPublicId, $actor, $reason, $paymentWindowExpired) {
            $order = Order::query()->where('public_id', $orderPublicId)->lockForUpdate()->first(['id', 'public_id', 'status']);
            if ($order === null) {
                throw new ApiException('NOT_FOUND', __('Order not found.'), 404);
            }

            if ($order->status === OrderStatus::Cancelled) {
                return false;
            }
            if ($paymentWindowExpired && $order->status !== OrderStatus::PendingPayment) {
                return false;
            }
            if (! self::isCancellable($order->status)) {
                throw new ApiException('ORDER_NOT_CANCELLABLE', __('This order can no longer be cancelled.'), 409, ['status' => $order->status->value]);
            }
            // The shipment rows stay locked to the end, so a pickup cannot land between this check and the cancellation.
            if ($this->shipments->isDispatched($order->id, lock: true)) {
                throw new ApiException('ORDER_NOT_CANCELLABLE', __('This order has been handed to the courier and can no longer be cancelled.'), 409, [
                    'status' => $order->status->value, 'reason' => 'dispatched',
                ]);
            }

            $this->lifecycle->transition($order->public_id, OrderStatus::Cancelled, $actor, $reason, $order->status);
            $this->shipments->cancelBeforePickup($order->id, $actor, $reason);   // after the order, so the timeline goes straight to Cancelled

            if ($paymentWindowExpired) {
                $this->stock->expire('order', $order->public_id);
            }
            $this->stock->release('order', $order->public_id);   // whatever is still active (all of it, unless expired above)
            $this->coupons->release($order->id);                 // after the stock: same lock order as place-order

            $payment = $this->payments->forOrders([$order->id])[$order->id] ?? null;
            if ($payment !== null && in_array($payment->status, [PaymentStatus::Pending, PaymentStatus::Initiated], true)) {
                $this->payments->transition($payment->publicId, PaymentStatus::Cancelled, $actor, $reason);
            }

            return true;
        }, self::ATTEMPTS);
    }
}
