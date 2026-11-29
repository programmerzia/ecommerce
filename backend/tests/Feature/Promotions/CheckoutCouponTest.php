<?php

require_once __DIR__.'/PromotionHelpers.php';

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderCancellation;
use App\Platform\Money\Money;
use App\Platform\Settings\Settings;
use Illuminate\Support\Facades\DB;

/* CRT-04 in the quote, PRM-03 redemption at place-order and the use given back at cancellation. */

function assertQuoteInvariant(array $q): void
{
    $sum = fn (string $key) => array_sum(array_map(fn ($l) => $l[$key]['amount'], $q['lines']));

    expect($sum('line_total'))->toBe($q['subtotal']['amount'])
        ->and($sum('discount_amount'))->toBe($q['discount_total']['amount'])
        ->and($sum('tax_amount'))->toBe($q['tax_total']['amount'])
        ->and($q['subtotal']['amount'] - $q['discount_total']['amount'] + $q['delivery_charge']['amount'] + $q['tax_total']['amount'])->toBe($q['grand_total']['amount']);
}

describe('quote', function () {
    it('shows a percentage discount, spread over the lines, with VAT after the discount', function () {
        [$a, $b] = stockedVariants([9, 9]);
        Settings::setMany(['vat_rate_bp' => 750, 'vat_inclusive' => false]);
        Settings::set('free_delivery_threshold', 99999999);
        setSellingPrice($b, '333.33');
        makeCoupon(['code' => 'EID10', 'type' => 'percentage', 'value' => null, 'value_bps' => 1000, 'max_discount_amount' => 50000]);
        addLine(asGuest(), $a, 1);
        addLine(asGuest(), $b, 7);
        applyCode(asGuest(), 'EID10')->assertOk();

        $q = quote(asGuest(), upazila('Debidwar'))->assertOk()->json('data');

        // 100000 + 7 x 33333 = 333331; 10% = 33333.1 -> 33333
        expect($q['subtotal']['amount'])->toBe(333331)->and($q['discount_total']['amount'])->toBe(33333)
            ->and($q['coupon'])->toMatchArray(['code' => 'EID10', 'valid' => true, 'error_code' => null, 'free_delivery' => false])
            ->and($q['coupon']['discount']['amount'])->toBe(33333);
        assertQuoteInvariant($q);
    });

    it('puts a scoped discount only on the eligible lines', function () {
        [$a] = stockedVariants([9], 'eligible');
        [$b] = stockedVariants([9], 'not-eligible');
        makeCoupon(['code' => 'ONLYA', 'value' => 15000, 'products' => [productOf($a)]]);
        addLine(asGuest(), $a, 2);
        addLine(asGuest(), $b, 1);
        applyCode(asGuest(), 'ONLYA')->assertOk();

        $q = quote(asGuest(), upazila())->assertOk()->json('data');
        $byVariant = collect($q['lines'])->keyBy('variant_id');

        expect($byVariant[$a]['discount_amount']['amount'])->toBe(15000)->and($byVariant[$b]['discount_amount']['amount'])->toBe(0);
        assertQuoteInvariant($q);
    });

    it('waives delivery with a free-delivery coupon', function () {
        [$a] = stockedVariants([9]);
        makeCoupon(['code' => 'FREESHIP', 'type' => 'free_delivery', 'value' => null]);
        addLine(asGuest(), $a);
        applyCode(asGuest(), 'FREESHIP')->assertOk();

        $q = quote(asGuest(), upazila('Debidwar'))->assertOk()->json('data');

        expect($q['delivery_charge']['amount'])->toBe(0)->and($q['free_delivery'])->toMatchArray(['applied' => true, 'reason' => 'coupon'])
            ->and($q['coupon']['free_delivery'])->toBeTrue()->and($q['grand_total']['amount'])->toBe(100000);
    });

    it('reports a coupon that no longer applies without failing, and charges full price', function () {
        [$a] = stockedVariants([9]);
        makeCoupon(['code' => 'SAVE200']);
        addLine(asGuest(), $a);
        applyCode(asGuest(), 'SAVE200')->assertOk();
        DB::table('coupons')->update(['is_active' => false]);

        $q = quote(asGuest(), upazila())->assertOk()->json('data');

        expect($q['coupon'])->toMatchArray(['code' => 'SAVE200', 'valid' => false, 'error_code' => 'COUPON_INVALID'])
            ->and($q['discount_total']['amount'])->toBe(0)->and($q['grand_total']['amount'])->toBe(106000);
    });

    it('judges the per-customer limit of a signed-in customer by the account phone at calculate', function () {
        [$a] = stockedVariants([9]);
        [, $auth] = customerWithToken('8801711223344');
        $c = makeCoupon(['code' => 'ONCE', 'usage_limit_per_customer' => 1]);
        addLine($auth, $a);
        applyCode($auth, 'ONCE')->assertOk();
        // A guest order earlier with the same phone used it.
        DB::table('coupon_redemptions')->insert(['coupon_id' => $c->id, 'order_id' => bareOrder()[0], 'phone' => '8801711223344', 'discount_amount' => '200.00', 'created_at' => now(), 'updated_at' => now()]);

        quote($auth, upazila())->assertOk()->assertJsonPath('data.coupon.valid', false)->assertJsonPath('data.coupon.error_code', 'COUPON_CUSTOMER_LIMIT');
    });
});

describe('place-order', function () {
    it('takes a use, writes the redemption and freezes the discount on the order', function () {
        [$a, $b] = stockedVariants([9, 9]);
        Settings::setMany(['vat_rate_bp' => 500, 'vat_inclusive' => false]);
        makeCoupon(['code' => 'SAVE200', 'usage_limit' => 10]);
        addLine(asGuest(), $a, 1);
        addLine(asGuest(), $b, 2);
        applyCode(asGuest(), 'SAVE200')->assertOk();
        $id = upazila('Debidwar');
        $total = quote(asGuest(), $id)->json('data.grand_total.amount');

        placeOrder(asGuest(), orderBody($id, $total))->assertCreated();

        $order = DB::table('orders')->first();
        $items = DB::table('order_items')->get();
        $p = fn (string $d) => Money::fromDecimal($d)->poisha;
        expect($order->coupon_code)->toBe('SAVE200')->and($p($order->discount_total))->toBe(20000)
            ->and($items->sum(fn ($i) => $p($i->discount_amount)))->toBe(20000)
            ->and($p($order->subtotal) - $p($order->discount_total) + $p($order->delivery_charge) + $p($order->tax_total))->toBe($p($order->grand_total))
            ->and(usedCount('SAVE200'))->toBe(1);
        $r = DB::table('coupon_redemptions')->first();
        expect($r->order_id)->toBe($order->id)->and($r->customer_id)->toBeNull()->and($r->phone)->toBe('8801822334455')
            ->and($r->discount_amount)->toBe('200.00')->and($r->delivery_discount)->toBe('0.00')->and($r->released_at)->toBeNull();

        // The order is a snapshot: changing or switching off the coupon later changes nothing on it.
        DB::table('coupons')->update(['value' => '999.00', 'is_active' => false]);
        expect(DB::table('orders')->value('discount_total'))->toBe('200.00');
    });

    it('records the waived delivery fee of a free-delivery coupon', function () {
        [$a] = stockedVariants([9]);
        makeCoupon(['code' => 'FREESHIP', 'type' => 'free_delivery', 'value' => null]);
        addLine(asGuest(), $a);
        applyCode(asGuest(), 'FREESHIP')->assertOk();

        placeOrderFor(asGuest(), [], 'Debidwar')->assertCreated();

        expect(DB::table('orders')->value('delivery_charge'))->toBe('0.00')
            ->and(DB::table('coupon_redemptions')->value('delivery_discount'))->toBe('120.00')
            ->and(DB::table('coupon_redemptions')->value('discount_amount'))->toBe('0.00');
    });

    it('limits a guest per phone: a second guest cart with the same phone is refused', function () {
        [$a] = stockedVariants([9]);
        makeCoupon(['code' => 'ONCE', 'usage_limit_per_customer' => 1]);
        foreach (['g1', 'g2'] as $g) {
            addLine(asGuest($g), $a);
            applyCode(asGuest($g), 'ONCE')->assertOk();   // the cart does not know the phone yet
        }

        placeOrderFor(asGuest('g1'), [])->assertCreated();
        $id = upazila();
        $total = quote(asGuest('g2'), $id)->json('data.grand_total.amount');
        placeOrder(asGuest('g2'), orderBody($id, $total))->assertStatus(422)->assertJsonPath('code', 'COUPON_CUSTOMER_LIMIT');

        placeOrder(asGuest('g2'), orderBody($id, $total, ['customer' => ['phone' => '01933445566']]))->assertCreated();   // another person
        expect(usedCount('ONCE'))->toBe(2)->and(DB::table('coupon_redemptions')->count())->toBe(2);
    });

    it('limits a customer whether they order signed in or as a guest with their phone', function () {
        [$a] = stockedVariants([9]);
        [$customer, $auth] = customerWithToken('8801711223344');
        makeCoupon(['code' => 'ONCE', 'usage_limit_per_customer' => 1]);
        addLine($auth, $a);
        applyCode($auth, 'ONCE')->assertOk();
        placeOrderFor($auth, [], 'Dhanmondi', ['customer' => ['name' => null, 'phone' => null]])->assertCreated();
        expect(DB::table('coupon_redemptions')->value('customer_id'))->toBe($customer->id);

        addLine(asGuest(), $a);
        applyCode(asGuest(), 'ONCE')->assertOk();
        $id = upazila();
        $total = quote(asGuest(), $id)->json('data.grand_total.amount');
        placeOrder(asGuest(), orderBody($id, $total, ['customer' => ['phone' => '01711223344']]))->assertStatus(422)->assertJsonPath('code', 'COUPON_CUSTOMER_LIMIT');

        addLine($auth, $a);
        applyCode($auth, 'ONCE')->assertStatus(422)->assertJsonPath('code', 'COUPON_CUSTOMER_LIMIT');   // the cart knows the customer
    });

    it('gives a first-order coupon only to someone who has not ordered', function () {
        [$a] = stockedVariants([9]);
        makeCoupon(['code' => 'WELCOME', 'first_order_only' => true]);
        placeOrderFor(asGuest('first'), [$a => 1])->assertCreated();   // no coupon, phone 01822334455

        addLine(asGuest('second'), $a);
        applyCode(asGuest('second'), 'WELCOME')->assertOk();
        $id = upazila();
        $total = quote(asGuest('second'), $id)->json('data.grand_total.amount');
        placeOrder(asGuest('second'), orderBody($id, $total))->assertStatus(422)->assertJsonPath('code', 'COUPON_FIRST_ORDER_ONLY');
        placeOrder(asGuest('second'), orderBody($id, $total, ['customer' => ['phone' => '01933445566']]))->assertCreated();
    });

    it('fails the whole order when the last use went between the quote and the order, and rolls everything back', function () {
        [$a] = stockedVariants([9]);
        makeCoupon(['code' => 'LAST', 'usage_limit' => 1]);
        addLine(asGuest(), $a, 2);
        applyCode(asGuest(), 'LAST')->assertOk();
        $id = upazila();
        $total = quote(asGuest(), $id)->json('data.grand_total.amount');
        DB::table('coupons')->update(['used_count' => 1]);   // someone else took it

        placeOrder(asGuest(), orderBody($id, $total))->assertStatus(422)->assertJsonPath('code', 'COUPON_USAGE_LIMIT');

        expect(DB::table('orders')->count())->toBe(0)->and(DB::table('payments')->count())->toBe(0)
            ->and(DB::table('stock_reservations')->count())->toBe(0)->and(DB::table('coupon_redemptions')->count())->toBe(0)
            ->and(usedCount('LAST'))->toBe(1)->and(availableOf($a))->toBe(9)
            ->and(DB::table('cart_items')->count())->toBe(1);
        assertStockConsistent();
    });

    it('rolls back the use when something after the redemption fails', function () {
        [$a] = stockedVariants([9]);
        makeCoupon(['code' => 'SAVE200', 'usage_limit' => 5]);
        addLine(asGuest(), $a);
        applyCode(asGuest(), 'SAVE200')->assertOk();
        $id = upazila();
        $total = quote(asGuest(), $id)->json('data.grand_total.amount');

        placeOrder(asGuest(), orderBody($id, $total + 1))->assertStatus(409)->assertJsonPath('code', 'CHECKOUT_TOTAL_CHANGED');

        expect(usedCount('SAVE200'))->toBe(0)->and(DB::table('coupon_redemptions')->count())->toBe(0);
    });
});

describe('cancellation', function () {
    it('gives the use back exactly once, however often the order is cancelled', function () {
        [$a] = stockedVariants([9]);
        makeCoupon(['code' => 'LIMITED', 'usage_limit' => 1, 'usage_limit_per_customer' => 1]);
        addLine(asGuest(), $a);
        applyCode(asGuest(), 'LIMITED')->assertOk();
        $order = placeOrderFor(asGuest(), [])->assertCreated()->json('data.order');
        expect(usedCount('LIMITED'))->toBe(1);

        $body = ['order_number' => $order['order_number'], 'phone' => '01822334455', 'reason' => 'Ordered by mistake'];
        cartCall('POST', '/orders/cancel', ['Idempotency-Key' => 'c1'], $body)->assertOk();
        cartCall('POST', '/orders/cancel', ['Idempotency-Key' => 'c2'], $body)->assertOk();
        expect(app(OrderCancellation::class)->cancel($order['id'], Actor::system(), 'again'))->toBeFalse();

        expect(usedCount('LIMITED'))->toBe(0)
            ->and(DB::table('coupon_redemptions')->whereNotNull('released_at')->count())->toBe(1);

        // The use and the per-phone allowance are back: the same person can use it again.
        addLine(asGuest(), $a);
        applyCode(asGuest(), 'LIMITED')->assertOk();
        placeOrderFor(asGuest(), [])->assertCreated();
        expect(usedCount('LIMITED'))->toBe(1)->and(DB::table('coupon_redemptions')->count())->toBe(2);
    });

    it('gives the use back when the reservation sweep cancels an unpaid order', function () {
        [$a] = stockedVariants([9]);
        makeCoupon(['code' => 'SAVE200']);
        addLine(asGuest(), $a);
        applyCode(asGuest(), 'SAVE200')->assertOk();
        $order = placeOrderFor(asGuest(), [])->assertCreated()->json('data.order');
        DB::table('orders')->update(['status' => 'pending_payment']);

        expect(app(OrderCancellation::class)->cancelIfUnpaid($order['id'], 'Payment window expired'))->toBeTrue()
            ->and(usedCount('SAVE200'))->toBe(0);
    });

    it('does nothing for an order without a coupon', function () {
        [$a] = stockedVariants([9]);
        makeCoupon(['code' => 'SAVE200', 'used_count' => 4]);
        $order = placeOrderFor(asGuest(), [$a => 1])->assertCreated()->json('data.order');

        cartCall('POST', '/orders/cancel', ['Idempotency-Key' => 'c1'], ['order_number' => $order['order_number'], 'phone' => '01822334455', 'reason' => 'No longer needed'])->assertOk();

        expect(usedCount('SAVE200'))->toBe(4);
    });
});
