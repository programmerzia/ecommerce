<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Models\Cart;
use App\Modules\Cart\Models\CartItem;
use App\Modules\Cart\Support\CartOwner;
use App\Modules\Cart\Support\CartPricer;
use App\Modules\Cart\Support\CartStore;
use Illuminate\Support\Facades\DB;

class ClearCart
{
    public function __construct(private CartStore $carts, private CartPricer $pricer) {}

    public function handle(CartOwner $owner): PricedCart
    {
        $cart = $this->carts->find($owner);
        if ($cart) {
            DB::transaction(function () use ($cart) {
                CartItem::query()->where('cart_id', $cart->id)->delete();
                Cart::query()->whereKey($cart->id)->update(['coupon_code' => null, 'last_activity_at' => now()]);
            });
            $cart->coupon_code = null;
        }

        return $this->pricer->price($cart);
    }
}
