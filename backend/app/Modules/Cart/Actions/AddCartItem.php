<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Models\CartItem;
use App\Modules\Cart\Support\CartOwner;
use App\Modules\Cart\Support\CartPricer;
use App\Modules\Cart\Support\CartStore;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/**
 * Adds `quantity` units of a variant. An existing line grows (the SQL is one upsert on the unique
 * (cart_id, variant_id) key, so a concurrent add of the same variant adds to the line, never duplicates it).
 * The price seen now becomes the line's `unit_price_at_add`. The cart never reserves stock: a quantity above
 * what is available is kept and shown clamped with `quantity_adjusted`.
 */
class AddCartItem
{
    public function __construct(
        private CartStore $carts,
        private CartPricer $pricer,
        private ProductCatalog $catalog,
        private StockLedger $stock,
    ) {}

    public function handle(CartOwner $owner, int $variantId, int $quantity): PricedCart
    {
        $variant = $this->catalog->variantsForSale([$variantId])[$variantId] ?? null;
        if ($variant === null || ! $variant->sellable) {
            throw new ApiException('PRODUCT_UNAVAILABLE', __('This product is not available.'), 409, ['variant_id' => $variantId]);
        }

        $available = $this->stock->available([$variantId])[$variantId] ?? 0;
        if ($available < 1) {
            throw new ApiException('OUT_OF_STOCK', __('This product is out of stock.'), 409,
                ['lines' => [['variant_id' => $variantId, 'requested' => $quantity, 'available' => 0]]]);
        }

        $maxLine = (int) config('cart.max_quantity_per_line');
        $cart = $this->carts->findOrCreate($owner);

        $existing = CartItem::query()->where('cart_id', $cart->id)->where('variant_id', $variantId)->value('quantity');
        if ($existing === null && CartItem::query()->where('cart_id', $cart->id)->count() >= (int) config('cart.max_lines')) {
            throw new ApiException('CART_FULL', __('The cart cannot hold more than :n different products.', ['n' => config('cart.max_lines')]), 422,
                ['max_lines' => (int) config('cart.max_lines')]);
        }
        if (($existing ?? 0) + $quantity > $maxLine) {
            throw new ApiException('QUANTITY_LIMIT_EXCEEDED', __('You can buy at most :n of one product.', ['n' => $maxLine]), 422,
                ['max_quantity' => $maxLine, 'in_cart' => (int) ($existing ?? 0)]);
        }

        $table = (new CartItem)->getTable();
        DB::statement(
            "INSERT INTO {$table} (cart_id, variant_id, quantity, unit_price_at_add, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) "
            .'ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + ?, ?), unit_price_at_add = ?, updated_at = ?',
            [$cart->id, $variantId, $quantity, $variant->unitPrice->toDecimal(), now(), now(),
                $quantity, $maxLine, $variant->unitPrice->toDecimal(), now()],
        );
        $this->carts->touch($cart);

        return $this->pricer->price($this->carts->find($owner));
    }
}
