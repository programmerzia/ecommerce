<?php

require_once __DIR__.'/CartHelpers.php';

use App\Modules\Cart\Models\Cart;
use App\Modules\Cart\Models\CartItem;
use App\Modules\Promotions\Contracts\DiscountCalculator;
use App\Modules\Promotions\Contracts\DiscountDraft;
use App\Modules\Promotions\Contracts\DiscountResult;
use App\Modules\Promotions\Support\NullDiscountCalculator;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;

function put(array $headers, int $variantId, int $quantity = 1)
{
    return cartCall('POST', '/cart/items', $headers, ['variant_id' => $variantId, 'quantity' => $quantity]);
}

describe('merge on sign-in', function () {
    it('sums quantities of the same variant, keeps the other lines and deletes the guest cart', function () {
        [$a, $b, $c] = stockedVariants([20, 20, 20]);
        [$customer, $auth] = customerWithToken();
        put($auth, $a, 2)->assertOk();
        put($auth, $b, 1)->assertOk();
        put(asGuest(), $a, 3)->assertOk();
        put(asGuest(), $c, 4)->assertOk();

        $cart = cartCall('POST', '/cart/merge', $auth + asGuest())->assertOk()->json('data');

        $byVariant = collect($cart['items'])->keyBy('variant_id');
        expect($byVariant[$a]['quantity'])->toBe(5)
            ->and($byVariant[$b]['quantity'])->toBe(1)
            ->and($byVariant[$c]['quantity'])->toBe(4)
            ->and($cart['subtotal']['amount'])->toBe(1000000);
        expect(Cart::whereNull('customer_id')->count())->toBe(0)
            ->and(CartItem::count())->toBe(3);
        cartCall('GET', '/cart', asGuest())->assertJsonPath('data.items', []);   // the guest token is spent
    });

    it('is safe to call twice', function () {
        [$a] = stockedVariants([20]);
        [, $auth] = customerWithToken();
        put(asGuest(), $a, 3)->assertOk();

        $first = cartCall('POST', '/cart/merge', $auth + asGuest())->assertOk()->json('data');
        $second = cartCall('POST', '/cart/merge', $auth + asGuest())->assertOk()->json('data');

        expect($second['items'][0]['quantity'])->toBe(3)->and($second['subtotal'])->toBe($first['subtotal'])->and(CartItem::first()->quantity)->toBe(3);
    });

    it('clamps to stock and to the line limit, and drops what cannot be bought', function () {
        config(['cart.max_quantity_per_line' => 6]);
        [$a, $b, $gone] = stockedVariants([4, 20, 20]);
        [, $auth] = customerWithToken();
        put($auth, $a, 2)->assertOk();
        put(asGuest(), $a, 3)->assertOk();     // 2 + 3 = 5, only 4 in stock
        put(asGuest(), $b, 5)->assertOk();
        put($auth, $b, 4)->assertOk();         // 4 + 5 = 9, line limit 6
        put(asGuest(), $gone, 1)->assertOk();
        DB::table('product_variants')->where('id', $gone)->update(['is_active' => false]);

        $cart = cartCall('POST', '/cart/merge', $auth + asGuest())->assertOk()->json('data');

        $byVariant = collect($cart['items'])->keyBy('variant_id');
        expect($byVariant)->toHaveCount(2)->and($byVariant[$a]['quantity'])->toBe(4)->and($byVariant[$b]['quantity'])->toBe(6)
            ->and(CartItem::where('variant_id', $gone)->exists())->toBeFalse();
    });

    it('keeps the customer coupon and adopts the guest one only when the customer has none', function () {
        [$a] = stockedVariants([20]);
        [$one, $authOne] = customerWithToken('8801711000001');
        [$two, $authTwo] = customerWithToken('8801711000002');
        put($authOne, $a)->assertOk();
        put(asGuest('x'), $a)->assertOk();
        put(asGuest('y'), $a)->assertOk();
        Cart::where('customer_id', $one->id)->update(['coupon_code' => 'MINE']);
        Cart::whereNull('customer_id')->update(['coupon_code' => 'GUESTCODE']);

        cartCall('POST', '/cart/merge', $authOne + asGuest('x'))->assertOk();
        cartCall('POST', '/cart/merge', $authTwo + asGuest('y'))->assertOk();

        expect(Cart::where('customer_id', $one->id)->value('coupon_code'))->toBe('MINE')
            ->and(Cart::where('customer_id', $two->id)->value('coupon_code'))->toBe('GUESTCODE');
    });

    it('turns a guest cart into the customer cart when the customer had none', function () {
        [$a] = stockedVariants([20]);
        [$customer, $auth] = customerWithToken();
        put(asGuest(), $a, 2)->assertOk();

        cartCall('POST', '/cart/merge', $auth + asGuest())->assertOk()->assertJsonPath('data.item_count', 2);
        expect(Cart::count())->toBe(1)->and(Cart::first()->customer_id)->toBe($customer->id);
    });

    it('needs a signed-in customer and a guest token, and never exposes another guest cart', function () {
        [$a] = stockedVariants([20]);
        [, $auth] = customerWithToken();
        put(asGuest('victim'), $a, 2)->assertOk();

        cartCall('POST', '/cart/merge', asGuest('victim'))->assertStatus(401);
        cartCall('POST', '/cart/merge', $auth)->assertStatus(422)->assertJsonPath('code', 'GUEST_TOKEN_REQUIRED');
        cartCall('POST', '/cart/merge', $auth + asGuest('guess'))->assertOk()->assertJsonPath('data.items', []);   // wrong token: nothing to take
        expect(Cart::whereNull('customer_id')->count())->toBe(1);
    });
});

describe('coupon', function () {
    it('rejects every code until Promotions exists, leaving the cart unchanged', function () {
        expect(app(DiscountCalculator::class))->toBeInstanceOf(NullDiscountCalculator::class);
        [$a] = stockedVariants([20]);
        put(asGuest(), $a)->assertOk();

        cartCall('POST', '/cart/coupon', asGuest(), ['code' => 'EID10'])->assertStatus(422)->assertJsonPath('code', 'COUPON_INVALID');
        cartCall('GET', '/cart', asGuest())->assertJsonPath('data.coupon', null)->assertJsonPath('data.discount_total.amount', 0);
    });

    it('needs something in the cart and a code', function () {
        cartCall('POST', '/cart/coupon', asGuest(), ['code' => 'EID10'])->assertStatus(422)->assertJsonPath('code', 'CART_EMPTY');
        cartCall('POST', '/cart/coupon', asGuest(), [])->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
    });

    it('stores an accepted code and shows the discount in the totals, capped at the subtotal', function () {
        app()->bind(DiscountCalculator::class, fn () => new class implements DiscountCalculator
        {
            public function apply(DiscountDraft $draft): DiscountResult
            {
                return match ($draft->couponCode) {
                    null => DiscountResult::none(),
                    'EID10' => new DiscountResult(true, $draft->subtotal->percentage(1000)),
                    'HUGE' => new DiscountResult(true, Money::fromPoisha(99999999)),
                    default => DiscountResult::rejected('COUPON_EXPIRED', 'Expired'),
                };
            }
        });
        [$a] = stockedVariants([20]);
        put(asGuest(), $a, 2)->assertOk();

        $cart = cartCall('POST', '/cart/coupon', asGuest(), ['code' => ' eid10 '])->assertOk()->json('data');
        expect($cart['coupon'])->toMatchArray(['code' => 'EID10', 'valid' => true])
            ->and($cart['coupon']['discount']['amount'])->toBe(20000)
            ->and($cart['subtotal']['amount'])->toBe(200000)->and($cart['discount_total']['amount'])->toBe(20000)->and($cart['total']['amount'])->toBe(180000);
        expect(Cart::first()->coupon_code)->toBe('EID10');

        cartCall('POST', '/cart/coupon', asGuest(), ['code' => 'NOPE'])->assertStatus(422)->assertJsonPath('code', 'COUPON_EXPIRED');
        expect(Cart::first()->coupon_code)->toBe('EID10');   // the failed attempt changed nothing

        cartCall('POST', '/cart/coupon', asGuest(), ['code' => 'HUGE'])->assertOk()->assertJsonPath('data.total.amount', 0);

        cartCall('DELETE', '/cart/coupon', asGuest())->assertOk()->assertJsonPath('data.coupon', null)->assertJsonPath('data.total.amount', 200000);
        cartCall('DELETE', '/cart/coupon', asGuest())->assertOk();   // idempotent
        expect(Cart::first()->coupon_code)->toBeNull();
    });

    it('reprices the discount on every read and flags a coupon that stopped applying, keeping the code', function () {
        $valid = true;
        app()->bind(DiscountCalculator::class, fn () => new class($valid) implements DiscountCalculator
        {
            public function __construct(private bool $valid) {}

            public function apply(DiscountDraft $draft): DiscountResult
            {
                if ($draft->couponCode === null) {
                    return DiscountResult::none();
                }

                return $this->valid ? new DiscountResult(true, Money::fromPoisha(5000)) : DiscountResult::rejected('COUPON_MIN_SPEND', 'Spend more');
            }
        });
        [$a] = stockedVariants([20]);
        put(asGuest(), $a)->assertOk();
        cartCall('POST', '/cart/coupon', asGuest(), ['code' => 'X'])->assertOk();

        Cart::query()->update(['coupon_code' => 'X']);
        app()->bind(DiscountCalculator::class, fn () => new class implements DiscountCalculator
        {
            public function apply(DiscountDraft $draft): DiscountResult
            {
                return $draft->couponCode === null ? DiscountResult::none() : DiscountResult::rejected('COUPON_MIN_SPEND', 'Spend more');
            }
        });

        cartCall('GET', '/cart', asGuest())->assertOk()
            ->assertJsonPath('data.coupon.valid', false)->assertJsonPath('data.coupon.message', 'Spend more')
            ->assertJsonPath('data.discount_total.amount', 0)->assertJsonPath('data.total.amount', 100000);
    });

    it('clears the coupon with the cart', function () {
        [$a] = stockedVariants([20]);
        put(asGuest(), $a)->assertOk();
        Cart::query()->update(['coupon_code' => 'X']);

        cartCall('DELETE', '/cart', asGuest())->assertOk()->assertJsonPath('data.coupon', null);
        expect(Cart::first()->coupon_code)->toBeNull();
    });
});

it('has a null discount calculator that accepts no code', function () {
    $calculator = new NullDiscountCalculator;
    $draft = fn (?string $code) => new DiscountDraft($code, [], Money::fromPoisha(1000));

    expect($calculator->apply($draft(null))->valid)->toBeTrue()
        ->and($calculator->apply($draft('ANY'))->valid)->toBeFalse()
        ->and($calculator->apply($draft('ANY'))->errorCode)->toBe('COUPON_INVALID')
        ->and($calculator->apply($draft('ANY'))->discount->isZero())->toBeTrue();
});
