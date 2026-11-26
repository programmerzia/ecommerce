<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Models\Cart;
use App\Modules\Cart\Support\CartOwner;
use App\Modules\Cart\Support\CartPricer;
use App\Modules\Cart\Support\CartStore;

class RemoveCoupon
{
    public function __construct(private CartStore $carts, private CartPricer $pricer) {}

    public function handle(CartOwner $owner): PricedCart
    {
        $cart = $this->carts->find($owner);
        if ($cart && $cart->coupon_code !== null) {
            Cart::query()->whereKey($cart->id)->update(['coupon_code' => null, 'last_activity_at' => now()]);
            $cart->coupon_code = null;
        }

        return $this->pricer->price($cart);
    }
}
