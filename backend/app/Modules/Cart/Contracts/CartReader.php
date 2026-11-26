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
}
