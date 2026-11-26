<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Models\CartItem;
use App\Modules\Cart\Support\CartOwner;
use App\Modules\Cart\Support\CartPricer;
use App\Modules\Cart\Support\CartStore;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Platform\Http\ApiException;

/** Sets a line's quantity (1 or more; remove the line to take it out). Above the stock it is kept and shown clamped. */
class UpdateCartItem
{
    public function __construct(private CartStore $carts, private CartPricer $pricer, private ProductCatalog $catalog) {}

    public function handle(CartOwner $owner, int $itemId, int $quantity): PricedCart
    {
        $maxLine = (int) config('cart.max_quantity_per_line');
        if ($quantity > $maxLine) {
            throw new ApiException('QUANTITY_LIMIT_EXCEEDED', __('You can buy at most :n of one product.', ['n' => $maxLine]), 422, ['max_quantity' => $maxLine]);
        }

        $cart = $this->carts->find($owner);
        $item = $cart ? CartItem::query()->where('cart_id', $cart->id)->whereKey($itemId)->first(['id', 'variant_id']) : null;
        if ($item === null) {
            throw new ApiException('NOT_FOUND', __('That item is not in your cart.'), 404);
        }

        $changes = ['quantity' => $quantity];
        $variant = $this->catalog->variantsForSale([$item->variant_id])[$item->variant_id] ?? null;
        if ($variant?->sellable) {
            $changes['unit_price_at_add'] = $variant->unitPrice->toDecimal();   // the customer is looking at this line: the price they see now is the baseline
        }
        CartItem::query()->whereKey($item->id)->update($changes);
        $this->carts->touch($cart);

        return $this->pricer->price($cart);
    }
}
