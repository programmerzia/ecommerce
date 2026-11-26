<?php

require_once __DIR__.'/CartHelpers.php';

use App\Modules\Cart\Contracts\CartReader;
use App\Modules\Cart\Models\Cart;
use App\Modules\Cart\Models\CartItem;
use App\Modules\Cart\Support\CartOwner;
use App\Modules\Cart\Support\CartStore;
use App\Modules\Catalog\Contracts\VariantSnapshot;
use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Platform\Money\Money;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

function addToCart(array $headers, int $variantId, int $quantity = 1)
{
    return cartCall('POST', '/cart/items', $headers, ['variant_id' => $variantId, 'quantity' => $quantity]);
}

describe('cart: resolution and isolation', function () {
    it('answers an empty cart without creating one', function () {
        cartCall('GET', '/cart', asGuest())->assertOk()
            ->assertJsonPath('data.items', [])
            ->assertJsonPath('data.subtotal.amount', 0)
            ->assertJsonPath('data.item_count', 0);
        cartCall('GET', '/cart')->assertOk()->assertJsonPath('data.items', []);   // no token at all

        expect(Cart::count())->toBe(0);
    });

    it('creates the cart on the first write and stores only the hash of the guest token', function () {
        [$v] = stockedVariants([5]);

        addToCart(asGuest(), $v)->assertOk();

        $cart = Cart::first();
        expect($cart->guest_token_hash)->toBe(hash('sha256', guestToken()))
            ->and($cart->customer_id)->toBeNull()
            ->and(DB::table('carts')->where('guest_token_hash', guestToken())->exists())->toBeFalse();
    });

    it('requires a guest token on writes and rejects a malformed one', function () {
        [$v] = stockedVariants([5]);

        addToCart([], $v)->assertStatus(422)->assertJsonPath('code', 'GUEST_TOKEN_REQUIRED');
        addToCart(['X-Guest-Token' => 'short'], $v)->assertStatus(422)->assertJsonPath('code', 'GUEST_TOKEN_INVALID');
        cartCall('GET', '/cart', ['X-Guest-Token' => 'short'])->assertStatus(422)->assertJsonPath('code', 'GUEST_TOKEN_INVALID');
    });

    it('keeps guests apart: another token never sees the cart', function () {
        [$v] = stockedVariants([5]);
        addToCart(asGuest('a'), $v, 2)->assertOk();

        cartCall('GET', '/cart', asGuest('a'))->assertJsonPath('data.item_count', 2);
        cartCall('GET', '/cart', asGuest('b'))->assertJsonPath('data.items', []);
        cartCall('GET', '/cart')->assertJsonPath('data.items', []);
    });

    it('keeps customers apart from each other and from a guest cart', function () {
        [$v] = stockedVariants([5]);
        [, $alice] = customerWithToken('8801711000001');
        [, $bob] = customerWithToken('8801711000002');

        addToCart($alice, $v, 3)->assertOk();
        addToCart(asGuest(), $v, 1)->assertOk();

        cartCall('GET', '/cart', $alice)->assertJsonPath('data.item_count', 3);
        cartCall('GET', '/cart', $bob)->assertJsonPath('data.items', []);
        cartCall('GET', '/cart', asGuest())->assertJsonPath('data.item_count', 1);
        // A signed-in customer's guest header is ignored: their own cart wins.
        cartCall('GET', '/cart', $bob + asGuest())->assertJsonPath('data.items', []);
    });

    it('cannot touch a line of another cart, by id', function () {
        [$v] = stockedVariants([5]);
        addToCart(asGuest('a'), $v, 2)->assertOk();
        $itemId = CartItem::first()->id;

        cartCall('PUT', "/cart/items/{$itemId}", asGuest('b'), ['quantity' => 5])->assertStatus(404)->assertJsonPath('code', 'NOT_FOUND');
        cartCall('DELETE', "/cart/items/{$itemId}", asGuest('b'))->assertOk();   // idempotent, but removes nothing
        expect(CartItem::first()->quantity)->toBe(2);
    });

    it('answers 401 for a bad bearer token instead of falling back to a guest cart', function () {
        cartCall('GET', '/cart', ['Authorization' => 'Bearer nonsense'] + asGuest())->assertStatus(401)->assertJsonPath('code', 'UNAUTHENTICATED');
    });
});

describe('cart: lines', function () {
    it('adds, grows a line, updates and removes, always answering the whole cart', function () {
        [$a, $b] = stockedVariants([20, 20]);

        $cart = addToCart(asGuest(), $a, 2)->assertOk()->json('data');
        expect($cart['items'])->toHaveCount(1)
            ->and($cart['items'][0])->toMatchArray(['variant_id' => $a, 'quantity' => 2, 'price_changed' => false, 'quantity_adjusted' => false, 'in_stock' => true])
            ->and($cart['items'][0]['unit_price'])->toBe(['amount' => 100000, 'currency' => 'BDT'])
            ->and($cart['items'][0]['line_total']['amount'])->toBe(200000)
            ->and($cart['subtotal']['amount'])->toBe(200000)
            ->and($cart['total']['amount'])->toBe(200000);

        addToCart(asGuest(), $a, 3)->assertJsonPath('data.items.0.quantity', 5);   // same line grows
        $cart = addToCart(asGuest(), $b, 1)->json('data');
        expect($cart['items'])->toHaveCount(2)->and($cart['item_count'])->toBe(6)->and($cart['subtotal']['amount'])->toBe(600000);

        $itemId = $cart['items'][0]['id'];
        cartCall('PUT', "/cart/items/{$itemId}", asGuest(), ['quantity' => 1])->assertOk()
            ->assertJsonPath('data.item_count', 2)->assertJsonPath('data.subtotal.amount', 200000);
        cartCall('DELETE', "/cart/items/{$itemId}", asGuest())->assertOk()->assertJsonCount(1, 'data.items');
        cartCall('DELETE', "/cart/items/{$itemId}", asGuest())->assertOk()->assertJsonCount(1, 'data.items');   // twice is fine
        cartCall('DELETE', '/cart', asGuest())->assertOk()->assertJsonPath('data.items', [])->assertJsonPath('data.subtotal.amount', 0);
        expect(CartItem::count())->toBe(0);
    });

    it('validates input', function () {
        [$v] = stockedVariants([5]);
        cartCall('POST', '/cart/items', asGuest(), [])->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
        addToCart(asGuest(), $v, 0)->assertStatus(422);
        addToCart(asGuest(), $v, 1000)->assertStatus(422);
        addToCart(asGuest(), $v, 1)->assertOk();
        cartCall('PUT', '/cart/items/'.CartItem::first()->id, asGuest(), ['quantity' => 0])->assertStatus(422);
    });

    it('refuses a variant that does not exist, is inactive, or whose product is a draft', function () {
        [$active, $inactive] = stockedVariants([5, 5]);
        DB::table('product_variants')->where('id', $inactive)->update(['is_active' => false]);

        addToCart(asGuest(), 999999)->assertStatus(409)->assertJsonPath('code', 'PRODUCT_UNAVAILABLE');
        addToCart(asGuest(), $inactive)->assertStatus(409)->assertJsonPath('code', 'PRODUCT_UNAVAILABLE');

        DB::table('products')->update(['status' => 'draft']);
        addToCart(asGuest(), $active)->assertStatus(409)->assertJsonPath('code', 'PRODUCT_UNAVAILABLE');
        expect(Cart::count())->toBe(0);
    });

    it('refuses to add something with no stock, listing the line', function () {
        [$v] = stockedVariants([0]);

        addToCart(asGuest(), $v, 2)->assertStatus(409)->assertJsonPath('code', 'OUT_OF_STOCK')
            ->assertJsonPath('errors.lines.0', ['variant_id' => $v, 'requested' => 2, 'available' => 0]);
    });

    it('enforces the per-line quantity limit and the number of lines', function () {
        config(['cart.max_quantity_per_line' => 4, 'cart.max_lines' => 2]);
        [$a, $b, $c] = stockedVariants([50, 50, 50]);

        addToCart(asGuest(), $a, 3)->assertOk();
        addToCart(asGuest(), $a, 2)->assertStatus(422)->assertJsonPath('code', 'QUANTITY_LIMIT_EXCEEDED')->assertJsonPath('errors.max_quantity', 4);
        cartCall('PUT', '/cart/items/'.CartItem::first()->id, asGuest(), ['quantity' => 5])->assertStatus(422)->assertJsonPath('code', 'QUANTITY_LIMIT_EXCEEDED');
        addToCart(asGuest(), $b, 1)->assertOk();
        addToCart(asGuest(), $c, 1)->assertStatus(422)->assertJsonPath('code', 'CART_FULL');
        addToCart(asGuest(), $b, 1)->assertOk();   // an existing line still grows
    });
});

describe('cart: repricing and stock', function () {
    it('prices every read live and flags a changed price, with the old one', function () {
        [$v] = stockedVariants([10]);
        addToCart(asGuest(), $v, 2)->assertOk();

        setSellingPrice($v, '900.00');   // was 1000.00
        $line = cartCall('GET', '/cart', asGuest())->assertOk()->json('data');
        expect($line['items'][0])->toMatchArray(['price_changed' => true])
            ->and($line['items'][0]['unit_price']['amount'])->toBe(90000)
            ->and($line['items'][0]['previous_unit_price']['amount'])->toBe(100000)
            ->and($line['subtotal']['amount'])->toBe(180000);

        // A dearer price is flagged too, and the stored baseline is untouched by reads.
        DB::table('product_variants')->where('id', $v)->update(['regular_price' => '1100.00']);
        setSellingPrice($v, '1100.00');
        cartCall('GET', '/cart', asGuest())->assertJsonPath('data.items.0.price_changed', true)->assertJsonPath('data.subtotal.amount', 220000);
        expect(CartItem::first()->unit_price_at_add->poisha)->toBe(100000);
    });

    it('re-adding the line takes the new price as the baseline', function () {
        [$v] = stockedVariants([10]);
        addToCart(asGuest(), $v, 1)->assertOk();
        setSellingPrice($v, '900.00');

        addToCart(asGuest(), $v, 1)->assertJsonPath('data.items.0.price_changed', false)->assertJsonPath('data.items.0.quantity', 2);
    });

    it('shows a quantity clamped to stock with quantity_adjusted, and recovers when stock returns', function () {
        [$v] = stockedVariants([10]);
        addToCart(asGuest(), $v, 6)->assertOk();

        app(StockLedger::class)->adjust($v, -7, 'count');   // 3 left
        $item = cartCall('GET', '/cart', asGuest())->assertOk()->json('data.items.0');
        expect($item)->toMatchArray(['quantity' => 3, 'requested_quantity' => 6, 'max_quantity' => 3, 'quantity_adjusted' => true, 'in_stock' => true])
            ->and($item['line_total']['amount'])->toBe(300000);
        cartCall('GET', '/cart', asGuest())->assertJsonPath('data.subtotal.amount', 300000)->assertJsonPath('data.item_count', 3);

        app(StockLedger::class)->restock($v, 20, RestockReason::Opening);
        cartCall('GET', '/cart', asGuest())->assertJsonPath('data.items.0.quantity', 6)->assertJsonPath('data.items.0.quantity_adjusted', false);
    });

    it('keeps a sold-out line at quantity 0, out of the totals', function () {
        [$a, $b] = stockedVariants([5, 5]);
        addToCart(asGuest(), $a, 2)->assertOk();
        addToCart(asGuest(), $b, 1)->assertOk();
        app(StockLedger::class)->adjust($a, -5, 'sold elsewhere');

        $cart = cartCall('GET', '/cart', asGuest())->assertOk()->json('data');
        expect($cart['items'][0])->toMatchArray(['quantity' => 0, 'in_stock' => false, 'quantity_adjusted' => true])
            ->and($cart['subtotal']['amount'])->toBe(100000)
            ->and($cart['item_count'])->toBe(1);
    });

    it('does not count reserved stock as available', function () {
        [$v] = stockedVariants([5]);
        addToCart(asGuest(), $v, 5)->assertOk();
        app(StockLedger::class)->reserve([$v => 4], 'order', 'ORD-1');

        cartCall('GET', '/cart', asGuest())->assertJsonPath('data.items.0.quantity', 1)->assertJsonPath('data.items.0.quantity_adjusted', true);
    });

    it('removes lines that became unsellable and says so', function () {
        [$a, $b, $c] = stockedVariants([5, 5, 5]);
        foreach ([$a, $b, $c] as $v) {
            addToCart(asGuest(), $v, 1)->assertOk();
        }
        DB::table('product_variants')->where('id', $a)->update(['is_active' => false]);
        DB::table('product_variants')->where('id', $b)->update(['deleted_at' => now()]);

        $cart = cartCall('GET', '/cart', asGuest())->assertOk()->json('data');
        expect(array_column($cart['items'], 'variant_id'))->toBe([$c])
            ->and($cart['subtotal']['amount'])->toBe(100000)
            ->and(array_column($cart['notices'], 'variant_id'))->toBe([$a, $b])
            ->and($cart['notices'][0])->toMatchArray(['code' => 'ITEM_REMOVED', 'reason' => 'variant_inactive'])
            ->and($cart['notices'][0]['name_en'])->toBeString()
            ->and($cart['notices'][1])->toMatchArray(['reason' => 'variant_removed', 'name_en' => null]);

        cartCall('GET', '/cart', asGuest())->assertJsonPath('data.notices', []);   // told once
        expect(CartItem::count())->toBe(1);
    });

    it('removes lines of a product that was archived', function () {
        [$v] = stockedVariants([5]);
        addToCart(asGuest(), $v, 1)->assertOk();
        DB::table('products')->update(['status' => 'archived']);

        cartCall('GET', '/cart', asGuest())->assertJsonPath('data.items', [])->assertJsonPath('data.notices.0.reason', 'product_not_active');
    });

    it('uses a fixed number of queries however many lines the cart has', function () {
        $variants = stockedVariants([9, 9, 9, 9, 9, 9, 9, 9]);
        $count = function (): int {
            DB::flushQueryLog();
            DB::enableQueryLog();
            cartCall('GET', '/cart', asGuest())->assertOk();
            $n = count(DB::getQueryLog());
            DB::disableQueryLog();

            return $n;
        };

        addToCart(asGuest(), $variants[0], 1)->assertOk();
        $one = $count();
        foreach (array_slice($variants, 1) as $v) {
            addToCart(asGuest(), $v, 2)->assertOk();
        }
        $eight = $count();

        expect($eight)->toBe($one)->and($eight)->toBeLessThanOrEqual(10);
    });

    it('has a fixed query count on a write as well', function () {
        $variants = stockedVariants([9, 9, 9, 9, 9, 9]);
        addToCart(asGuest(), $variants[0], 1)->assertOk();
        $measure = function (int $variant): int {
            DB::flushQueryLog();
            DB::enableQueryLog();
            addToCart(asGuest(), $variant, 1)->assertOk();
            $n = count(DB::getQueryLog());
            DB::disableQueryLog();

            return $n;
        };
        $first = $measure($variants[1]);
        foreach (array_slice($variants, 2, 3) as $v) {
            addToCart(asGuest(), $v, 1)->assertOk();
        }

        expect($measure($variants[5]))->toBe($first);
    });
});

describe('cart: concurrency and storage rules', function () {
    it('cannot hold the same variant twice in a cart (unique key)', function () {
        [$v] = stockedVariants([5]);
        addToCart(asGuest(), $v)->assertOk();
        $cartId = Cart::first()->id;

        expect(fn () => DB::table('cart_items')->insert(['cart_id' => $cartId, 'variant_id' => $v, 'quantity' => 1, 'unit_price_at_add' => '10.00']))
            ->toThrow(QueryException::class);
    });

    it('turns a second add of the same variant into one line, whichever request wins', function () {
        [$v] = stockedVariants([5]);
        $cart = app(CartStore::class)->findOrCreate(CartOwner::guest(guestToken()));
        $sql = 'INSERT INTO cart_items (cart_id, variant_id, quantity, unit_price_at_add, created_at, updated_at) VALUES (?, ?, 1, ?, NOW(), NOW()) ON DUPLICATE KEY UPDATE quantity = LEAST(quantity + 1, 10)';

        DB::statement($sql, [$cart->id, $v, '1000.00']);
        DB::statement($sql, [$cart->id, $v, '1000.00']);

        expect(CartItem::count())->toBe(1)->and(CartItem::first()->quantity)->toBe(2);
    });

    it('creates one cart when the first write races (insert-or-ignore on the owner key)', function () {
        $store = app(CartStore::class);
        $owner = CartOwner::guest(guestToken());

        $a = $store->findOrCreate($owner);
        Cart::query()->insertOrIgnore(['guest_token_hash' => $owner->guestHash, 'last_activity_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        $b = $store->findOrCreate($owner);

        expect($a->id)->toBe($b->id)->and(Cart::count())->toBe(1);
    });

    it('refuses a cart with two owners or none, and a non-positive quantity', function () {
        [$v] = stockedVariants([5]);
        [$customer] = customerWithToken();
        $row = ['last_activity_at' => now(), 'created_at' => now(), 'updated_at' => now()];

        expect(fn () => DB::table('carts')->insert($row))->toThrow(QueryException::class);
        expect(fn () => DB::table('carts')->insert($row + ['customer_id' => $customer->id, 'guest_token_hash' => hash('sha256', 'x')]))->toThrow(QueryException::class);

        $id = DB::table('carts')->insertGetId($row + ['customer_id' => $customer->id]);
        expect(fn () => DB::table('cart_items')->insert(['cart_id' => $id, 'variant_id' => $v, 'quantity' => 0, 'unit_price_at_add' => '1.00']))
            ->toThrow(QueryException::class);
    });

    it('rate limits cart writes per owner but not reads', function () {
        config(['cart.write_limit_per_minute' => 3]);
        [$v] = stockedVariants([50]);

        foreach (range(1, 3) as $i) {
            addToCart(asGuest('a'), $v)->assertOk();
        }
        addToCart(asGuest('a'), $v)->assertStatus(429)->assertJsonPath('code', 'RATE_LIMITED');
        addToCart(asGuest('b'), $v)->assertOk();   // another guest has their own allowance
        cartCall('GET', '/cart', asGuest('a'))->assertOk();
    });
});

describe('cart: customer carts', function () {
    it('creates a customer cart on first write and lets a customer carry it across calls', function () {
        [$v] = stockedVariants([5]);
        [$customer, $headers] = customerWithToken();

        addToCart($headers, $v, 2)->assertOk();
        expect(Cart::first()->customer_id)->toBe($customer->id)->and(Cart::first()->guest_token_hash)->toBeNull();
        cartCall('GET', '/cart', $headers)->assertJsonPath('data.item_count', 2);
        addToCart($headers, $v, 1)->assertJsonPath('data.items.0.quantity', 3);
        expect(Cart::count())->toBe(1);
    });

    it('rejects a staff token on the cart', function () {
        actingAsStaff();
        $token = Auth::guard('staff')->user()->createToken('t')->plainTextToken;

        cartCall('GET', '/cart', ['Authorization' => 'Bearer '.$token])->assertStatus(401);
    });
});

it('reads the cart for Checkout through the CartReader contract', function () {
    [$a, $b] = stockedVariants([5, 5]);
    [$customer, $headers] = customerWithToken();
    addToCart($headers, $a, 2)->assertOk();
    addToCart($headers, $b, 1)->assertOk();

    $priced = app(CartReader::class)->forCustomer($customer->id);

    expect($priced->lines)->toHaveCount(2)
        ->and($priced->lines[0]->variant)->toBeInstanceOf(VariantSnapshot::class)
        ->and($priced->lines[0]->quantity)->toBe(2)
        ->and($priced->lines[0]->lineTotal)->toEqual(Money::fromPoisha(200000))
        ->and($priced->subtotal)->toEqual(Money::fromPoisha(300000))
        ->and($priced->itemCount)->toBe(3)
        ->and(app(CartReader::class)->forCustomer($customer->id + 99)->lines)->toBe([]);
});
