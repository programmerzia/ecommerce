<?php

require_once __DIR__.'/CheckoutHelpers.php';

use App\Platform\Settings\Settings;
use Illuminate\Support\Facades\DB;

/*
| CHK-02 / CHK-03: POST /checkout/calculate and GET /payment/methods, for guests and customers.
| stockedVariants() prices every variant at ৳1,000 (100000 poisha).
*/

it('quotes a guest cart: lines, totals, delivery, ETA and COD', function () {
    [$a, $b] = stockedVariants([5, 5]);
    addLine(asGuest(), $a, 1);
    addLine(asGuest(), $b, 1);

    $data = quote(asGuest(), upazila('Debidwar'))->assertOk()->json('data');

    expect($data['lines'])->toHaveCount(2)
        ->and($data['lines'][0])->toMatchArray(['variant_id' => $a, 'quantity' => 1, 'unit_price' => ['amount' => 100000, 'currency' => 'BDT'],
            'line_total' => ['amount' => 100000, 'currency' => 'BDT'], 'discount_amount' => ['amount' => 0, 'currency' => 'BDT'], 'tax_amount' => ['amount' => 0, 'currency' => 'BDT']])
        ->and($data['subtotal']['amount'])->toBe(200000)
        // ৳2,000 reaches the default threshold: delivery is free.
        ->and($data['delivery_charge']['amount'])->toBe(0)
        ->and($data['free_delivery'])->toBe(['applied' => true, 'reason' => 'threshold', 'threshold' => ['amount' => 200000, 'currency' => 'BDT']])
        ->and($data['tax_total']['amount'])->toBe(0)
        ->and($data['grand_total']['amount'])->toBe(200000)
        ->and($data['delivery']['zone']['code'])->toBe('outside_dhaka')
        ->and($data['delivery']['base_fee']['amount'])->toBe(12000)
        ->and($data['delivery']['eta_days'])->toBe(['min' => 3, 'max' => 5])
        ->and($data['coupon'])->toBeNull()
        ->and($data['cod'])->toBe(['available' => true, 'reasons' => [], 'limit' => ['amount' => 1500000, 'currency' => 'BDT'], 'min_order' => ['amount' => 0, 'currency' => 'BDT']])
        ->and($data['item_count'])->toBe(2);
});

it('charges the zone fee below the threshold and adds VAT from the setting, per line', function () {
    [$a] = stockedVariants([5]);
    addLine(asGuest(), $a, 1);
    Settings::setMany(['vat_rate_bp' => 1500, 'vat_inclusive' => false]);   // VAT added on top (the inclusive mode: VatAndCodRulesTest)

    $data = quote(asGuest(), upazila('Savar'))->assertOk()->json('data');

    expect($data['delivery_charge']['amount'])->toBe(10000)
        ->and($data['free_delivery']['applied'])->toBeFalse()
        ->and($data['lines'][0]['tax_amount']['amount'])->toBe(15000)
        ->and($data['tax_total']['amount'])->toBe(15000)
        ->and($data['grand_total']['amount'])->toBe(100000 + 10000 + 15000);
});

it('quotes a signed-in customer\'s own cart, never a guest\'s', function () {
    [$a] = stockedVariants([5]);
    [, $headers] = customerWithToken();
    addLine($headers, $a, 2);
    addLine(asGuest(), $a, 1);

    quote($headers, upazila())->assertOk()->assertJsonPath('data.subtotal.amount', 200000);
});

it('refuses an empty cart, an unknown area and an unknown method', function () {
    $id = upazila();
    quote(asGuest(), $id)->assertStatus(422)->assertJsonPath('code', 'CART_EMPTY');
    quote([], $id)->assertStatus(422)->assertJsonPath('code', 'CART_EMPTY');

    [$a] = stockedVariants([5]);
    addLine(asGuest(), $a);
    quote(asGuest(), 999999)->assertStatus(422)->assertJsonPath('code', 'LOCATION_NOT_SERVICEABLE');
    quote(asGuest(), $id, 'paypal')->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED')->assertJsonStructure(['errors' => ['payment_method']]);
    cartCall('POST', '/checkout/calculate', ['Authorization' => 'Bearer nonsense'], ['upazila_id' => $id, 'payment_method' => 'cod'])->assertStatus(401);
});

it('lists payment methods: COD available, online methods disabled until a provider exists', function () {
    [$a] = stockedVariants([5]);
    addLine(asGuest(), $a);

    $data = cartCall('GET', '/payment/methods?upazila_id='.upazila(), asGuest())->assertOk()->json('data');

    expect(array_column($data['methods'], 'code'))->toBe(['cod', 'bkash', 'nagad', 'card'])
        ->and($data['methods'][0])->toBe(['code' => 'cod', 'name_en' => 'Cash on Delivery', 'name_bn' => 'ক্যাশ অন ডেলিভারি', 'online' => false, 'available' => true, 'reason' => null])
        ->and(array_column($data['methods'], 'available'))->toBe([true, false, false, false])
        ->and(array_unique(array_column(array_slice($data['methods'], 1), 'reason')))->toBe(['method_disabled'])
        ->and($data['grand_total']['amount'])->toBe(106000);
});

it('makes COD unavailable with a reason: order value, zone, product flag, disabled by config', function (callable $arrange, string $reason) {
    [$a] = stockedVariants([5]);
    addLine(asGuest(), $a);
    $id = upazila();
    $arrange($a);

    $cod = cartCall('GET', '/payment/methods?upazila_id='.$id, asGuest())->assertOk()->json('data.methods.0');
    expect($cod['available'])->toBeFalse()->and($cod['reason'])->toBe($reason);
})->with([
    'above the COD limit' => [fn () => Settings::set('cod_limit', 105999), 'order_value_above_limit'],
    'below the COD minimum' => [fn () => Settings::set('cod_min_order', 106001), 'order_value_below_minimum'],
    'zone without COD' => [fn () => DB::table('delivery_zones')->update(['cod_available' => false]), 'zone_not_supported'],
    'product without COD' => [fn () => DB::table('products')->update(['cod_allowed' => false]), 'product_not_eligible'],
    'COD switched off' => [fn () => config(['payments.methods.cod.enabled' => false]), 'method_disabled'],
]);

it('requires the area for payment methods and an owner with something in the cart', function () {
    cartCall('GET', '/payment/methods', asGuest())->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
    cartCall('GET', '/payment/methods?upazila_id='.upazila(), asGuest())->assertStatus(422)->assertJsonPath('code', 'CART_EMPTY');
});
