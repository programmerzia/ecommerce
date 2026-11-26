<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Support\CartOwner;
use App\Modules\Cart\Support\CartPricer;
use App\Modules\Cart\Support\CartStore;

class ShowCart
{
    public function __construct(private CartStore $carts, private CartPricer $pricer) {}

    public function handle(?CartOwner $owner): PricedCart
    {
        return $this->pricer->price($owner ? $this->carts->find($owner) : null);
    }
}
