<?php

namespace App\Modules\Promotions\Contracts;

use App\Platform\Http\ApiException;

/**
 * PUBLIC CONTRACT of the Promotions module (PRM-03): a use of a coupon is taken when an order is placed and given
 * back when it is cancelled. Both run inside the caller's transaction, so they commit or roll back with the order.
 */
interface CouponRedemptions
{
    /**
     * Takes one use: `UPDATE coupons SET used_count = used_count + 1 WHERE code = ? AND <active, in window,
     * used_count < usage_limit>` (the row stays locked to the caller's commit, so concurrent orders on one coupon
     * run one after the other), then counts this phone's (or customer's) unreleased redemptions with a locking read
     * against `usage_limit_per_customer`, then writes the redemption row. Call it after the order row exists.
     *
     * @throws ApiException 422 COUPON_INVALID, COUPON_NOT_STARTED, COUPON_EXPIRED, COUPON_USAGE_LIMIT, COUPON_CUSTOMER_LIMIT.
     *                      The caller's transaction must roll back (the increment is undone with it).
     */
    public function redeem(NewRedemption $redemption): void;

    /**
     * Gives the use of an order back: claims its redemption with `UPDATE ... SET released_at = now WHERE order_id = ?
     * AND released_at IS NULL`, and only when that claimed the row decrements `used_count`. Calling it again (a
     * second cancel, a retry) does nothing.
     *
     * @return bool true when this call gave a use back; false when the order had no coupon or it was already given back
     */
    public function release(int $orderId): bool;
}
