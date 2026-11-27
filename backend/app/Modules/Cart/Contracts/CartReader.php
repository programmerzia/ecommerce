<?php

namespace App\Modules\Cart\Contracts;

use Illuminate\Http\Request;

/**
 * PUBLIC CONTRACT of the Cart module: how Checkout reads the cart. Always priced from live Catalog data
 * and stock, so it is never stale; lines that stopped being sellable are removed as a side effect
 * (reported in `notices`). Resolves the owner like the cart endpoints do: the customer token when signed
 * in, else the `X-Guest-Token` header. No cart yet (or no token) gives an empty PricedCart.
 */
interface CartReader
{
    public function forRequest(Request $request): PricedCart;

    public function forCustomer(int $customerId): PricedCart;

    /**
     * Like forRequest(), but first locks the cart row (SELECT ... FOR UPDATE) until the caller's
     * transaction ends, so two place-orders on the same cart run one after the other: the second
     * sees the cart the first one cleared. Call it inside a transaction.
     */
    public function forCheckout(Request $request): PricedCart;

    /**
     * Empties the caller's cart (every line and the coupon) after an order was placed from it.
     * Runs inside the caller's transaction when there is one, so a rolled-back order leaves the cart intact.
     * No cart (or no owner) is a no-op.
     */
    public function clearForRequest(Request $request): void;
}
