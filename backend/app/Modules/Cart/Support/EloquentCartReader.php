<?php

namespace App\Modules\Cart\Support;

use App\Modules\Cart\Contracts\CartReader;
use App\Modules\Cart\Contracts\PricedCart;
use Illuminate\Http\Request;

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
}
