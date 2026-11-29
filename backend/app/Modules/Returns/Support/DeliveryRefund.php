<?php

namespace App\Modules\Returns\Support;

use App\Modules\Orders\Contracts\ReturnableOrder;
use App\Modules\Returns\Contracts\ReturnStatus;
use App\Modules\Returns\Models\OrderReturn;
use App\Platform\Money\Money;
use App\Platform\Settings\Settings;

/**
 * Whether a return also refunds the order's delivery charge (RET-03). By default never. With the setting
 * `refund_delivery_charge_on_full_return` on, it does when, with this return, every unit of every line of the
 * order is back (or asked back), every reason of this return is the store's fault (`damaged`, `wrong_item`),
 * and no other return of the order has refunded it already.
 */
final class DeliveryRefund
{
    /**
     * @param  array<int, int>  $covered  order item id => units returned including this return
     * @param  list<string>  $reasons  this return's reason codes
     */
    public static function for(ReturnableOrder $order, array $covered, array $reasons, Money $alreadyRefunded): Money
    {
        if (! Settings::get('refund_delivery_charge_on_full_return') || $order->deliveryCharge->isZero() || ! $alreadyRefunded->isZero()) {
            return Money::zero();
        }
        foreach ($order->items as $item) {
            if (($covered[$item->id] ?? 0) < $item->quantity) {
                return Money::zero();
            }
        }
        foreach ($reasons as $reason) {
            if (! ReturnReason::from($reason)->isStoreFault()) {
                return Money::zero();
            }
        }

        return $order->deliveryCharge;
    }

    /** The delivery charge other (not rejected or cancelled) returns of the order already carry. */
    public static function alreadyRefunded(int $orderId, ?int $exceptReturnId = null): Money
    {
        return Money::fromDecimal((string) OrderReturn::query()->where('order_id', $orderId)
            ->whereNotIn('status', [ReturnStatus::Rejected->value, ReturnStatus::Cancelled->value])
            ->when($exceptReturnId !== null, fn ($q) => $q->whereKeyNot($exceptReturnId))
            ->sum('delivery_refund'));
    }
}
