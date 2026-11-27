<?php

namespace App\Modules\Cart\Support;

use App\Modules\Cart\Models\Cart;

/** Finds and lazily creates carts. Creation is insert-or-ignore on the unique owner key, so two first writes cannot make two carts. */
class CartStore
{
    /** @param  bool  $lock  SELECT ... FOR UPDATE (only meaningful inside a transaction) */
    public function find(CartOwner $owner, bool $lock = false): ?Cart
    {
        return Cart::query()->select(Cart::COLUMNS)
            ->when($owner->customerId !== null,
                fn ($q) => $q->where('customer_id', $owner->customerId),
                fn ($q) => $q->where('guest_token_hash', $owner->guestHash))
            ->when($lock, fn ($q) => $q->lockForUpdate())
            ->first();
    }

    public function findOrCreate(CartOwner $owner): Cart
    {
        $cart = $this->find($owner);
        if ($cart) {
            return $cart;
        }

        Cart::query()->insertOrIgnore([
            'customer_id' => $owner->customerId,
            'guest_token_hash' => $owner->guestHash,
            'last_activity_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $this->find($owner);
    }

    public function touch(Cart $cart): void
    {
        Cart::query()->whereKey($cart->id)->update(['last_activity_at' => now()]);
    }
}
