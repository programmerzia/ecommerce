<?php

namespace App\Modules\Cart\Support;

use App\Modules\Cart\Contracts\CartReader;
use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Models\Cart;
use App\Modules\Cart\Models\CartItem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class EloquentCartReader implements CartReader
{
    public function __construct(private CartStore $carts, private CartPricer $pricer) {}

    public function forRequest(Request $request): PricedCart
    {
        $owner = CartOwner::fromRequest($request, required: false);

        return $this->pricer->price($owner ? $this->carts->find($owner) : null);
    }

    public function forCustomer(int $customerId): PricedCart
    {
        return $this->pricer->price($this->carts->find(CartOwner::customer($customerId)));
    }

    public function forCheckout(Request $request): PricedCart
    {
        $owner = CartOwner::fromRequest($request, required: false);

        return $this->pricer->price($owner ? $this->carts->find($owner, lock: true) : null);
    }

    public function clearForRequest(Request $request): void
    {
        $owner = CartOwner::fromRequest($request, required: false);
        $cart = $owner ? $this->carts->find($owner) : null;
        if ($cart === null) {
            return;
        }

        DB::transaction(function () use ($cart) {
            CartItem::query()->where('cart_id', $cart->id)->delete();
            Cart::query()->whereKey($cart->id)->update(['coupon_code' => null, 'last_activity_at' => now()]);
        });
    }
}
