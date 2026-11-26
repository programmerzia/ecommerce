<?php

require_once __DIR__.'/CartHelpers.php';

use App\Modules\Cart\Models\Cart;
use App\Modules\Cart\Models\WishlistItem;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

function productIdOf(int $variantId): int
{
    return (int) DB::table('product_variants')->where('id', $variantId)->value('product_id');
}

describe('wishlist', function () {
    it('needs a signed-in customer', function () {
        cartCall('GET', '/wishlist', asGuest())->assertStatus(401);
        cartCall('POST', '/wishlist/items', asGuest(), ['product_id' => 1])->assertStatus(401);
        cartCall('DELETE', '/wishlist/items/1', asGuest())->assertStatus(401);
    });

    it('adds, lists newest first as product cards, and removes', function () {
        [$a] = stockedVariants([5], 'alpha');
        [$b] = stockedVariants([0], 'beta');
        [, $auth] = customerWithToken();
        $pa = productIdOf($a);
        $pb = productIdOf($b);

        cartCall('POST', '/wishlist/items', $auth, ['product_id' => $pa])->assertOk()->assertJsonPath('data.count', 1);
        $list = cartCall('POST', '/wishlist/items', $auth, ['product_id' => $pb])->assertOk()->json('data');

        expect($list['count'])->toBe(2)
            ->and(array_column($list['items'], 'product_id'))->toBe([$pb, $pa])
            ->and($list['items'][1]['product'])->toMatchArray(['id' => $pa, 'slug' => 'alpha', 'in_stock' => true, 'variant_id' => $a])
            ->and($list['items'][1]['product']['selling_price'])->toBe(['amount' => 100000, 'currency' => 'BDT'])
            ->and($list['items'][0]['product']['in_stock'])->toBeFalse()
            ->and($list['items'][1])->not->toHaveKey('purchase_cost');

        cartCall('GET', '/wishlist', $auth)->assertOk()->assertJsonPath('data.count', 2);
        cartCall('DELETE', "/wishlist/items/{$pb}", $auth)->assertOk()->assertJsonPath('data.count', 1)->assertJsonPath('data.items.0.product_id', $pa);
        cartCall('DELETE', "/wishlist/items/{$pb}", $auth)->assertOk()->assertJsonPath('data.count', 1);   // idempotent
    });

    it('is unique per customer and product, and adding twice is harmless', function () {
        [$a] = stockedVariants([5]);
        [$customer, $auth] = customerWithToken();
        $p = productIdOf($a);

        cartCall('POST', '/wishlist/items', $auth, ['product_id' => $p])->assertOk();
        cartCall('POST', '/wishlist/items', $auth, ['product_id' => $p])->assertOk()->assertJsonPath('data.count', 1);

        expect(WishlistItem::count())->toBe(1)
            ->and(fn () => DB::table('wishlist_items')->insert(['customer_id' => $customer->id, 'product_id' => $p]))->toThrow(QueryException::class);
    });

    it('keeps each customer\'s list private', function () {
        [$a] = stockedVariants([5]);
        [, $alice] = customerWithToken('8801711000001');
        [, $bob] = customerWithToken('8801711000002');
        $p = productIdOf($a);
        cartCall('POST', '/wishlist/items', $alice, ['product_id' => $p])->assertOk();

        cartCall('GET', '/wishlist', $bob)->assertJsonPath('data.count', 0);
        cartCall('DELETE', "/wishlist/items/{$p}", $bob)->assertOk();
        cartCall('GET', '/wishlist', $alice)->assertJsonPath('data.count', 1);
    });

    it('refuses products that are not on sale and hides ones that stopped being so', function () {
        [$a, $draft] = [stockedVariants([5], 'live')[0], stockedVariants([5], 'hidden')[0]];
        [, $auth] = customerWithToken();
        cartCall('POST', '/wishlist/items', $auth, ['product_id' => productIdOf($a)])->assertOk();
        cartCall('POST', '/wishlist/items', $auth, ['product_id' => productIdOf($draft)])->assertOk();

        DB::table('products')->where('id', productIdOf($draft))->update(['status' => 'draft']);
        cartCall('GET', '/wishlist', $auth)->assertJsonPath('data.count', 1)->assertJsonPath('data.items.0.product_id', productIdOf($a));
        cartCall('POST', '/wishlist/items', $auth, ['product_id' => productIdOf($draft)])->assertStatus(409)->assertJsonPath('code', 'PRODUCT_UNAVAILABLE');
        cartCall('POST', '/wishlist/items', $auth, ['product_id' => 999999])->assertStatus(409)->assertJsonPath('code', 'PRODUCT_UNAVAILABLE');
        cartCall('POST', '/wishlist/items', $auth, [])->assertStatus(422);
    });

    it('caps the list', function () {
        config(['cart.wishlist_max_items' => 1]);
        [$a] = stockedVariants([5], 'one');
        [$b] = stockedVariants([5], 'two');
        [, $auth] = customerWithToken();

        cartCall('POST', '/wishlist/items', $auth, ['product_id' => productIdOf($a)])->assertOk();
        cartCall('POST', '/wishlist/items', $auth, ['product_id' => productIdOf($a)])->assertOk();   // already there
        cartCall('POST', '/wishlist/items', $auth, ['product_id' => productIdOf($b)])->assertStatus(422)->assertJsonPath('code', 'WISHLIST_FULL');
    });

    it('uses a fixed number of queries for any list length', function () {
        $variants = array_map(fn ($i) => stockedVariants([3], "wl-{$i}")[0], range(1, 6));
        [, $auth] = customerWithToken();
        $measure = function () use ($auth): int {
            DB::flushQueryLog();
            DB::enableQueryLog();
            cartCall('GET', '/wishlist', $auth)->assertOk();
            $n = count(DB::getQueryLog());
            DB::disableQueryLog();

            return $n;
        };
        cartCall('POST', '/wishlist/items', $auth, ['product_id' => productIdOf($variants[0])])->assertOk();
        $one = $measure();
        foreach (array_slice($variants, 1) as $v) {
            cartCall('POST', '/wishlist/items', $auth, ['product_id' => productIdOf($v)])->assertOk();
        }

        expect($measure())->toBe($one);
    });
});

describe('guest cart pruning', function () {
    it('deletes guest carts idle for 30 days with their lines, and nothing else', function () {
        [$a] = stockedVariants([20]);
        [, $auth] = customerWithToken();
        foreach (['stale', 'fresh', 'edge'] as $seed) {
            cartCall('POST', '/cart/items', asGuest($seed), ['variant_id' => $a, 'quantity' => 1])->assertOk();
        }
        cartCall('POST', '/cart/items', $auth, ['variant_id' => $a, 'quantity' => 1])->assertOk();
        $hash = fn ($seed) => hash('sha256', guestToken($seed));
        Cart::where('guest_token_hash', $hash('stale'))->update(['last_activity_at' => now()->subDays(31)]);
        Cart::where('guest_token_hash', $hash('edge'))->update(['last_activity_at' => now()->subDays(29)]);
        Cart::whereNotNull('customer_id')->update(['last_activity_at' => now()->subDays(400)]);   // a customer cart is never pruned

        $this->artisan('cart:prune-guest')->expectsOutputToContain('Deleted 1 guest cart')->assertSuccessful();

        expect(Cart::whereNull('customer_id')->count())->toBe(2)
            ->and(Cart::whereNotNull('customer_id')->count())->toBe(1)
            ->and(DB::table('cart_items')->count())->toBe(3);
        cartCall('GET', '/cart', asGuest('stale'))->assertJsonPath('data.items', []);
    });

    it('honours the configured idle days and is scheduled daily', function () {
        [$a] = stockedVariants([20]);
        cartCall('POST', '/cart/items', asGuest(), ['variant_id' => $a, 'quantity' => 1])->assertOk();
        Cart::query()->update(['last_activity_at' => now()->subDays(8)]);

        config(['cart.guest_prune_days' => 7]);
        $this->artisan('cart:prune-guest')->assertSuccessful();
        expect(Cart::count())->toBe(0);

        $events = collect(app(Schedule::class)->events())->filter(fn ($e) => str_contains($e->command, 'cart:prune-guest'));
        expect($events)->toHaveCount(1)->and($events->first()->expression)->toBe('0 0 * * *');
    });

    it('touches the activity time on every write but not on reads', function () {
        [$a] = stockedVariants([20]);
        cartCall('POST', '/cart/items', asGuest(), ['variant_id' => $a, 'quantity' => 1])->assertOk();
        Cart::query()->update(['last_activity_at' => now()->subDays(10)]);

        cartCall('GET', '/cart', asGuest())->assertOk();
        expect(Cart::first()->last_activity_at->lt(now()->subDays(9)))->toBeTrue();

        cartCall('POST', '/cart/items', asGuest(), ['variant_id' => $a, 'quantity' => 1])->assertOk();
        expect(Cart::first()->last_activity_at->gt(now()->subMinute()))->toBeTrue();
    });
});
