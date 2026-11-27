<?php

require_once __DIR__.'/PromotionHelpers.php';
require_once __DIR__.'/../../Support/CheckoutConcurrency.php';

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/*
| PRM-03 under real parallelism on MySQL: separate PHP processes, each placing a real order through the whole HTTP
| stack at the same instant (same harness as Checkout's PlaceOrderConcurrencyTest). Stock is plentiful, so the
| coupon is the only thing they compete for.
*/

/** @return list<string> seeds of guests who each have one line and the coupon applied */
function couponCrowd(string $prefix, int $variantId, string $code, int $n = 10): array
{
    $seeds = array_map(fn ($c) => "{$prefix}-{$c}", array_slice(str_split('abcdefghijklmnop'), 0, $n));   // guestToken() pads seeds: no digits
    foreach ($seeds as $seed) {
        addLine(asGuest($seed), $variantId);
        applyCode(asGuest($seed), $code)->assertOk();
    }

    return $seeds;
}

/** @param  list<array{status: int, body: array}>  $results */
function outcomes(array $results): array
{
    $codes = array_count_values(array_map(fn ($r) => $r['status'] === 201 ? 'created' : $r['body']['code'], $results));
    ksort($codes);

    return $codes;
}

it('gives a coupon limited to 3 uses to exactly 3 of 10 parallel orders', function () {
    [$v] = stockedVariants([50], 'coupon-crowd');
    makeCoupon(['code' => 'THREE', 'usage_limit' => 3]);
    $seeds = couponCrowd('crowd', $v, 'THREE');
    $id = upazila();
    $total = quote(asGuest($seeds[0]), $id)->json('data.grand_total.amount');   // ৳1,000 - ৳200 + ৳60

    withCommittedCheckout(function () use ($seeds, $id, $total, $v) {
        $results = runCheckoutWorkers(array_map(fn ($i) => [
            'headers' => ['X-Guest-Token' => guestToken($seeds[$i]), 'Idempotency-Key' => (string) Str::uuid()],
            'body' => orderBody($id, $total, ['customer' => ['phone' => sprintf('0171100000%d', $i)]]),
        ], array_keys($seeds)));

        expect(outcomes($results))->toBe(['COUPON_USAGE_LIMIT' => 7, 'created' => 3])
            ->and(usedCount('THREE'))->toBe(3)
            ->and(DB::table('orders')->count())->toBe(3)
            ->and(DB::table('orders')->where('coupon_code', 'THREE')->where('discount_total', '200.00')->count())->toBe(3)
            ->and(DB::table('coupon_redemptions')->count())->toBe(3)
            ->and(DB::table('coupon_redemptions')->pluck('order_id')->sort()->values()->all())->toBe(DB::table('orders')->orderBy('id')->pluck('id')->all())
            ->and(DB::table('payments')->count())->toBe(3)
            ->and(DB::table('stock_reservations')->count())->toBe(3)   // the losers' reservations rolled back with them
            ->and((int) DB::table('inventories')->where('variant_id', $v)->value('reserved'))->toBe(3)
            ->and(DB::table('cart_items')->count())->toBe(7);          // the losers keep their carts
        assertStockConsistent();
    });
});

it('lets one phone use a once-per-customer coupon once, however many carts it orders from at the same instant', function () {
    [$v] = stockedVariants([50], 'coupon-phone');
    makeCoupon(['code' => 'ONCE', 'usage_limit_per_customer' => 1]);
    $seeds = couponCrowd('phone', $v, 'ONCE', 6);
    $id = upazila();
    $total = quote(asGuest($seeds[0]), $id)->json('data.grand_total.amount');

    withCommittedCheckout(function () use ($seeds, $id, $total) {
        $results = runCheckoutWorkers(array_map(fn ($seed) => [
            'headers' => ['X-Guest-Token' => guestToken($seed), 'Idempotency-Key' => (string) Str::uuid()],
            'body' => orderBody($id, $total),   // the same phone everywhere
        ], $seeds));

        expect(outcomes($results))->toBe(['COUPON_CUSTOMER_LIMIT' => 5, 'created' => 1])
            ->and(usedCount('ONCE'))->toBe(1)
            ->and(DB::table('coupon_redemptions')->count())->toBe(1)
            ->and(DB::table('orders')->count())->toBe(1);
        assertStockConsistent();
    });
});
