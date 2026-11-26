<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Models\CartItem;
use App\Modules\Cart\Support\CartOwner;
use App\Modules\Cart\Support\CartPricer;
use App\Modules\Cart\Support\CartStore;

/** Idempotent: removing a line that is already gone (or not yours) still answers with your cart. */
class RemoveCartItem
{
    public function __construct(private CartStore $carts, private CartPricer $pricer) {}

    public function handle(CartOwner $owner, int $itemId): PricedCart
    {
        $cart = $this->carts->find($owner);
        if ($cart) {
            CartItem::query()->where('cart_id', $cart->id)->whereKey($itemId)->delete();
            $this->carts->touch($cart);
        }

        return $this->pricer->price($cart);
    }
}
