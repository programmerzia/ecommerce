<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Models\WishlistItem;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Platform\Http\ApiException;

/** Idempotent: adding a product already on the list changes nothing. Only visible products can be added. */
class AddToWishlist
{
    public function __construct(private ProductCatalog $catalog, private ListWishlist $list) {}

    public function handle(int $customerId, int $productId): array
    {
        if ($this->catalog->publicCards([$productId]) === []) {
            throw new ApiException('PRODUCT_UNAVAILABLE', __('This product is not available.'), 409, ['product_id' => $productId]);
        }

        $query = WishlistItem::query()->where('customer_id', $customerId);
        if (! (clone $query)->where('product_id', $productId)->exists() && $query->count() >= (int) config('cart.wishlist_max_items')) {
            throw new ApiException('WISHLIST_FULL', __('Your wishlist is full.'), 422, ['max_items' => (int) config('cart.wishlist_max_items')]);
        }

        WishlistItem::query()->insertOrIgnore(['customer_id' => $customerId, 'product_id' => $productId, 'created_at' => now()]);

        return $this->list->handle($customerId);
    }
}
