<?php

require_once __DIR__.'/PromotionHelpers.php';

use App\Modules\Cart\Models\Cart;
use Illuminate\Support\Facades\DB;

/* CRT-04 with the real calculator: apply, remove, each COUPON_* code, and a coupon that stops applying. */

it('applies a fixed coupon, shows it in the totals and removes it', function () {
    [$a] = stockedVariants([20]);
    makeCoupon(['code' => 'WELCOME200']);
    addLine(asGuest(), $a, 2);

    $cart = applyCode(asGuest(), ' welcome200 ')->assertOk()->assertJsonPath('message', 'Coupon applied')->json('data');

    expect($cart['coupon'])->toBe([
        'code' => 'WELCOME200', 'valid' => true, 'error_code' => null, 'discount' => ['amount' => 20000, 'currency' => 'BDT'],
        'message' => null, 'free_delivery' => false,
    ])->and($cart['subtotal']['amount'])->toBe(200000)->and($cart['discount_total']['amount'])->toBe(20000)->and($cart['total']['amount'])->toBe(180000);
    expect(Cart::first()->coupon_code)->toBe('WELCOME200')->and(usedCount('WELCOME200'))->toBe(0);   // applying takes no use

    cartCall('DELETE', '/cart/coupon', asGuest())->assertOk()->assertJsonPath('data.coupon', null)->assertJsonPath('data.total.amount', 200000);
});

it('applies a percentage coupon with its cap and a free-delivery coupon', function () {
    [$a] = stockedVariants([20]);
    makeCoupon(['code' => 'EID10', 'type' => 'percentage', 'value' => null, 'value_bps' => 1000, 'max_discount_amount' => 50000, 'min_order_amount' => 300000]);
    makeCoupon(['code' => 'FREESHIP', 'type' => 'free_delivery', 'value' => null]);
    addLine(asGuest(), $a, 3);

    applyCode(asGuest(), 'EID10')->assertOk()->assertJsonPath('data.discount_total.amount', 30000);
    addLine(asGuest(), $a, 5);   // ৳8,000: 10% is ৳800, capped at ৳500
    cartCall('GET', '/cart', asGuest())->assertJsonPath('data.discount_total.amount', 50000)->assertJsonPath('data.total.amount', 750000);

    applyCode(asGuest(), 'FREESHIP')->assertOk()->assertJsonPath('data.coupon.free_delivery', true)
        ->assertJsonPath('data.coupon.discount.amount', 0)->assertJsonPath('data.coupon.code', 'FREESHIP');   // replaces EID10
});

it('answers each failure with its own code and leaves the cart unchanged', function (array $coupon, string $code, ?Closure $prepare = null) {
    $this->travelTo('2026-12-01 12:00:00');
    [$a] = stockedVariants([20]);
    [$customer, $auth] = customerWithToken('8801711223344');
    makeCoupon(['code' => 'GOOD']);
    makeCoupon($coupon + ['code' => 'TRY']);
    addLine($auth, $a);
    applyCode($auth, 'GOOD')->assertOk();
    if ($prepare) {
        $prepare($customer, $a);
    }

    $res = applyCode($auth, 'TRY')->assertStatus(422)->assertJsonPath('code', $code);

    expect($res->json('message'))->not->toBeEmpty()->and(Cart::first()->coupon_code)->toBe('GOOD');
})->with([
    'unknown' => [['code' => 'OTHER'], 'COUPON_INVALID'],
    'switched off' => [['is_active' => false], 'COUPON_INVALID'],
    'not started' => [['starts_at' => '2026-12-02 00:00:00'], 'COUPON_NOT_STARTED'],
    'expired' => [['ends_at' => '2026-12-01 12:00:00'], 'COUPON_EXPIRED'],
    'fully used' => [['usage_limit' => 5, 'used_count' => 5], 'COUPON_USAGE_LIMIT'],
    'min spend' => [['min_order_amount' => 100001], 'COUPON_MIN_SPEND'],
    'out of scope' => [['products' => [999999]], 'COUPON_NOT_APPLICABLE'],
    'first order only, customer ordered before' => [['first_order_only' => true], 'COUPON_FIRST_ORDER_ONLY', function ($customer) {
        DB::table('orders')->where('id', bareOrder()[0])->update(['customer_id' => $customer->id]);
    }],
    'per-customer limit used up' => [['usage_limit_per_customer' => 1], 'COUPON_CUSTOMER_LIMIT', function ($customer) {
        DB::table('coupon_redemptions')->insert(['coupon_id' => DB::table('coupons')->where('code', 'TRY')->value('id'), 'order_id' => bareOrder()[0],
            'customer_id' => $customer->id, 'phone' => '8801711223344', 'discount_amount' => '200.00', 'created_at' => now(), 'updated_at' => now()]);
    }],
]);

it('carries the minimum spend figures in errors', function () {
    [$a] = stockedVariants([20]);
    makeCoupon(['code' => 'BIG', 'min_order_amount' => 150000]);
    addLine(asGuest(), $a);

    applyCode(asGuest(), 'BIG')->assertStatus(422)->assertJsonPath('code', 'COUPON_MIN_SPEND')
        ->assertJsonPath('errors.min_order_amount', ['amount' => 150000, 'currency' => 'BDT'])
        ->assertJsonPath('errors.short_by', ['amount' => 50000, 'currency' => 'BDT']);
});

it('reports a coupon that stopped applying in the coupon state instead of breaking the cart', function () {
    $this->travelTo('2026-12-01 12:00:00');
    [$a, $b] = stockedVariants([20, 20]);
    makeCoupon(['code' => 'SPEND', 'min_order_amount' => 200000, 'ends_at' => '2026-12-05 00:00:00']);
    addLine(asGuest(), $a);
    addLine(asGuest(), $b);
    applyCode(asGuest(), 'SPEND')->assertOk()->assertJsonPath('data.discount_total.amount', 20000);

    $line = cartCall('GET', '/cart', asGuest())->json('data.items.1.id');
    $cart = cartCall('DELETE', "/cart/items/{$line}", asGuest())->assertOk()->json('data');   // below the minimum now

    expect($cart['coupon'])->toMatchArray(['code' => 'SPEND', 'valid' => false, 'error_code' => 'COUPON_MIN_SPEND', 'discount' => ['amount' => 0, 'currency' => 'BDT']])
        ->and($cart['discount_total']['amount'])->toBe(0)->and($cart['total']['amount'])->toBe(100000);

    addLine(asGuest(), $b);
    cartCall('GET', '/cart', asGuest())->assertJsonPath('data.coupon.valid', true)->assertJsonPath('data.discount_total.amount', 20000);

    $this->travelTo('2026-12-06 00:00:00');
    cartCall('GET', '/cart', asGuest())->assertOk()->assertJsonPath('data.coupon.valid', false)->assertJsonPath('data.coupon.error_code', 'COUPON_EXPIRED')
        ->assertJsonPath('data.total.amount', 200000);
    expect(Cart::first()->coupon_code)->toBe('SPEND');   // kept until the customer removes it
});

it('discounts only the lines in scope, by product or by category including descendants', function () {
    [$a] = stockedVariants([20], 'in-scope');
    [$b] = stockedVariants([20], 'other');
    $parent = $this->postJson('/api/v1/admin/categories', ['slug' => 'electronics', 'name_en' => 'Electronics', 'name_bn' => 'ইলেকট্রনিক্স'])->assertCreated()->json('data.id');
    $child = $this->postJson('/api/v1/admin/categories', ['slug' => 'phones', 'name_en' => 'Phones', 'name_bn' => 'ফোন', 'parent_id' => $parent])->assertCreated()->json('data.id');
    $this->patchJson('/api/v1/admin/products/'.productOf($a), ['category_id' => $child])->assertOk();
    makeCoupon(['code' => 'PHONE10', 'type' => 'percentage', 'value' => null, 'value_bps' => 1000, 'categories' => [$parent]]);
    makeCoupon(['code' => 'ONLYB', 'value' => 500000, 'products' => [productOf($b)]]);
    addLine(asGuest(), $a);
    addLine(asGuest(), $b);

    applyCode(asGuest(), 'PHONE10')->assertOk()->assertJsonPath('data.discount_total.amount', 10000);   // 10% of ৳1,000, not of ৳2,000
    applyCode(asGuest(), 'ONLYB')->assertOk()->assertJsonPath('data.discount_total.amount', 100000);    // capped at the eligible line
});

it('needs a buyable cart and a code', function () {
    makeCoupon();

    applyCode(asGuest(), 'SAVE200')->assertStatus(422)->assertJsonPath('code', 'CART_EMPTY');
    cartCall('POST', '/cart/coupon', asGuest(), [])->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
    cartCall('POST', '/cart/coupon', [], ['code' => 'SAVE200'])->assertStatus(422)->assertJsonPath('code', 'GUEST_TOKEN_REQUIRED');
});
