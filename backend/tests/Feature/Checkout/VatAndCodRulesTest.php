<?php

require_once __DIR__.'/../Orders/OrderHelpers.php';

use App\Platform\Settings\Settings;
use Illuminate\Support\Facades\DB;

it('reports VAT as included by default: the grand total does not change and the order freezes the mode and rate', function () {
    Settings::set('vat_rate_bp', 1500);
    [$a] = stockedVariants([5]);
    [, $headers] = customerWithToken();
    addLine($headers, $a, 1);   // ৳1,000 + ৳60 delivery

    $quote = quote($headers, upazila())->assertOk()->json('data');
    expect($quote['tax_inclusive'])->toBeTrue()
        ->and($quote['vat_rate_bp'])->toBe(1500)
        ->and($quote['tax_total']['amount'])->toBe(13043)
        ->and($quote['lines'][0]['tax_amount']['amount'])->toBe(13043)
        ->and($quote['grand_total']['amount'])->toBe(106000);

    $order = placeOrder($headers, orderBody(upazila(), 106000))->assertCreated()->json('data.order');
    expect($order['grand_total']['amount'])->toBe(106000);

    // A later change of the setting never touches the past order.
    Settings::set('vat_inclusive', false);
    $view = cartCall('GET', "/orders/{$order['id']}", $headers)->assertOk()->json('data');
    expect($view['tax_inclusive'])->toBeTrue()->and($view['vat_rate_bp'])->toBe(1500)
        ->and($view['tax_total']['amount'])->toBe(13043)->and($view['items'][0]['tax_amount']['amount'])->toBe(13043)
        ->and(DB::table('orders')->value('tax_inclusive'))->toBe(1);
});

it('adds VAT on top when vat_inclusive is off', function () {
    Settings::setMany(['vat_rate_bp' => 1500, 'vat_inclusive' => false]);
    [$a] = stockedVariants([5]);
    [, $headers] = customerWithToken();
    addLine($headers, $a, 1);

    $quote = quote($headers, upazila())->assertOk()->json('data');
    expect($quote['tax_inclusive'])->toBeFalse()
        ->and($quote['tax_total']['amount'])->toBe(15000)
        ->and($quote['grand_total']['amount'])->toBe(121000);

    $order = placeOrder($headers, orderBody(upazila(), 121000))->assertCreated()->json('data.order');
    $view = cartCall('GET', "/orders/{$order['id']}", $headers)->json('data');
    expect($view['tax_inclusive'])->toBeFalse()->and($view['grand_total']['amount'])->toBe(121000);
});

it('refuses COD below cod_min_order at quote and at place-order', function () {
    Settings::set('cod_min_order', 200000);
    [$a] = stockedVariants([5]);
    [, $headers] = customerWithToken();
    addLine($headers, $a, 1);

    $quote = quote($headers, upazila())->assertOk()->json('data');
    expect($quote['cod']['available'])->toBeFalse()
        ->and($quote['cod']['reasons'])->toBe(['order_value_below_minimum'])
        ->and($quote['cod']['min_order']['amount'])->toBe(200000);

    $res = placeOrder($headers, orderBody(upazila(), 106000))->assertStatus(422)->assertJsonPath('code', 'COD_NOT_AVAILABLE');
    expect($res->json('errors.reasons'))->toBe(['order_value_below_minimum'])
        ->and($res->json('errors.cod_min_order.amount'))->toBe(200000)
        ->and(DB::table('orders')->count())->toBe(0);
});

it('refuses COD above cod_limit at quote and at place-order', function () {
    Settings::set('cod_limit', 100000);
    [$a] = stockedVariants([5]);
    [, $headers] = customerWithToken();
    addLine($headers, $a, 1);

    expect(quote($headers, upazila())->json('data.cod.reasons'))->toBe(['order_value_above_limit']);
    placeOrder($headers, orderBody(upazila(), 106000))->assertStatus(422)->assertJsonPath('errors.reasons', ['order_value_above_limit']);
});
