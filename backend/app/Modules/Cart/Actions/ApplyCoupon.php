<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Models\Cart;
use App\Modules\Cart\Support\CartOwner;
use App\Modules\Cart\Support\CartPricer;
use App\Modules\Cart\Support\CartStore;
use App\Platform\Http\ApiException;

/**
 * Stores the code on the cart when the Promotions contract accepts it for the cart as it is now; otherwise
 * throws the contract's COUPON_* code and the cart is unchanged. Replaces any coupon already applied.
 */
class ApplyCoupon
{
    public function __construct(private CartStore $carts, private CartPricer $pricer) {}

    public function handle(CartOwner $owner, string $code): PricedCart
    {
        $cart = $this->carts->find($owner);
        $code = strtoupper(trim($code));

        if ($cart !== null) {
            $cart->coupon_code = $code;   // in memory only: priced as if applied
        }
        $priced = $this->pricer->price($cart);

        if ($cart === null || $priced->buyableLines() === []) {
            throw new ApiException('CART_EMPTY', __('Add something to your cart before applying a coupon.'), 422);
        }
        if (! $priced->couponValid) {
            throw new ApiException($priced->couponErrorCode ?? 'COUPON_INVALID', $priced->couponMessage ?? __('This coupon cannot be used.'), 422, $priced->couponDetails ?: null);
        }

        Cart::query()->whereKey($cart->id)->update(['coupon_code' => $code, 'last_activity_at' => now()]);

        return $priced;
    }
}
