<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Models\WishlistItem;

/** Idempotent. Removes only the signed-in customer's own entry. */
class RemoveFromWishlist
{
    public function __construct(private ListWishlist $list) {}

    public function handle(int $customerId, int $productId): array
    {
        WishlistItem::query()->where('customer_id', $customerId)->where('product_id', $productId)->delete();

        return $this->list->handle($customerId);
    }
}
