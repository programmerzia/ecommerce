<?php

namespace App\Modules\Cart\Actions;

use App\Modules\Cart\Contracts\PricedCart;
use App\Modules\Cart\Models\Cart;
use App\Modules\Cart\Models\CartItem;
use App\Modules\Cart\Support\CartOwner;
use App\Modules\Cart\Support\CartPricer;
use App\Modules\Cart\Support\CartStore;
use App\Modules\Catalog\Contracts\ProductCatalog;
use App\Modules\Inventory\Contracts\StockLedger;
use Illuminate\Support\Facades\DB;

/**
 * Call once right after sign-in. Folds the guest cart into the customer's: quantities of the same variant
 * add up, then are clamped to the per-line limit and to available stock; variants that cannot be bought
 * are dropped; the customer's own coupon wins (the guest's is adopted only when the customer has none).
 * The guest cart is then deleted. Safe to call twice (or concurrently): the guest cart row is locked, and
 * with no guest cart left the call just returns the customer's cart.
 */
class MergeGuestCart
{
    public function __construct(
        private CartStore $carts,
        private CartPricer $pricer,
        private ProductCatalog $catalog,
        private StockLedger $stock,
    ) {}

    public function handle(int $customerId, string $guestToken): PricedCart
    {
        $owner = CartOwner::customer($customerId);

        DB::transaction(function () use ($owner, $guestToken) {
            $guest = Cart::query()->select(Cart::COLUMNS)->where('guest_token_hash', CartOwner::guest($guestToken)->guestHash)->lockForUpdate()->first();
            if ($guest === null) {
                return;
            }

            $guestItems = CartItem::query()->where('cart_id', $guest->id)->get(['variant_id', 'quantity', 'unit_price_at_add']);
            if ($guestItems->isNotEmpty()) {
                $mine = $this->carts->findOrCreate($owner);
                $existing = CartItem::query()->where('cart_id', $mine->id)->pluck('quantity', 'variant_id');
                $ids = $guestItems->pluck('variant_id')->all();
                $snapshots = $this->catalog->variantsForSale($ids);
                $available = $this->stock->available($ids);
                $maxLine = (int) config('cart.max_quantity_per_line');
                $room = (int) config('cart.max_lines') - $existing->count();

                $rows = [];
                foreach ($guestItems as $item) {
                    $snapshot = $snapshots[$item->variant_id] ?? null;
                    $stock = $available[$item->variant_id] ?? 0;
                    if (! $snapshot?->sellable || $stock < 1) {
                        continue;
                    }
                    $isNew = ! $existing->has($item->variant_id);
                    if ($isNew && $room < 1) {
                        continue;
                    }
                    $room -= $isNew ? 1 : 0;

                    $rows[] = [
                        'cart_id' => $mine->id,
                        'variant_id' => $item->variant_id,
                        'quantity' => max(1, min((int) $existing->get($item->variant_id, 0) + $item->quantity, $stock, $maxLine)),
                        'unit_price_at_add' => $isNew ? $item->unit_price_at_add->toDecimal() : null,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }

                // Existing lines keep their baseline price; new ones carry the guest's.
                foreach ($rows as $row) {
                    $price = $row['unit_price_at_add'] ?? $snapshots[$row['variant_id']]->unitPrice->toDecimal();
                    $table = (new CartItem)->getTable();
                    DB::statement(
                        "INSERT INTO {$table} (cart_id, variant_id, quantity, unit_price_at_add, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) "
                        .'ON DUPLICATE KEY UPDATE quantity = ?, updated_at = ?',
                        [$row['cart_id'], $row['variant_id'], $row['quantity'], $price, $row['created_at'], $row['updated_at'], $row['quantity'], $row['updated_at']],
                    );
                }

                $update = ['last_activity_at' => now()];
                if ($guest->coupon_code !== null && $mine->coupon_code === null) {
                    $update['coupon_code'] = $guest->coupon_code;
                }
                Cart::query()->whereKey($mine->id)->update($update);
            }

            Cart::query()->whereKey($guest->id)->delete();   // its lines go with it (cascade)
        }, 3);

        return $this->pricer->price($this->carts->find($owner));
    }
}
