<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Models\WishlistItem;
use App\Modules\Catalog\Contracts\ProductCatalog;

/** The customer's wishlist, newest first, as public product cards. Products no longer visible are left out. Three queries plus Catalog's six. */
class ListWishlist
{
    public function __construct(private ProductCatalog $catalog) {}

    /** @return list<array{product_id: int, added_at: string, product: array<string, mixed>}> */
    public function handle(int $customerId): array
    {
        $rows = WishlistItem::query()->where('customer_id', $customerId)
            ->orderByDesc('created_at')->orderByDesc('id')->limit((int) config('cart.wishlist_max_items'))
            ->get(['id', 'product_id', 'created_at']);
        $cards = $this->catalog->publicCards($rows->pluck('product_id')->all());

        $items = [];
        foreach ($rows as $row) {
            if (isset($cards[$row->product_id])) {
                $items[] = ['product_id' => $row->product_id, 'added_at' => $row->created_at->toIso8601String(), 'product' => $cards[$row->product_id]];
            }
        }

        return $items;
    }
}
