<?php

use App\Modules\Catalog\Contracts\VariantSnapshot;
use App\Modules\Checkout\Support\QuoteCalculator;
use App\Modules\Checkout\Support\QuoteInput;
use App\Modules\Checkout\Support\QuoteLineInput;
use App\Modules\Geo\Contracts\DeliveryArea;
use App\Platform\Money\Money;

/*
| VAT decided as a setting (CONTEXT §6 #4): inclusive by default. Inclusive tax per line =
| round_half_up(taxable x rate / (10000 + rate)); the grand total does not change. Exclusive: added on top.
*/

it('rounds the VAT contained in an inclusive amount half up to the poisha', function (int $taxable, int $rate, int $expected) {
    expect((new QuoteCalculator)->lineTax(Money::fromPoisha($taxable), $rate, true)->poisha)->toBe($expected);
})->with([
    '৳1,150 at 15% contains ৳150' => [115000, 1500, 15000],
    '৳1,000 at 15% contains ৳130.43' => [100000, 1500, 13043],    // 13043.478...
    '৳1 at 15%: 13.04 poisha' => [100, 1500, 13],
    'half rounds up: 23 poisha at 15%' => [23, 1500, 3],          // 3.0 exactly
    'just below half: 2 poisha at 15%' => [2, 1500, 0],            // 0.26
    'exactly half rounds up' => [10050, 50, 50],                   // 10050 x 50 / 10050 = 50
    '৳99.99 at 7.5%' => [9999, 750, 698],                          // 697.60...
    'zero rate' => [115000, 0, 0],
    'zero amount' => [0, 1500, 0],
]);

it('adds exclusive VAT on top, rounded half up', function (int $taxable, int $rate, int $expected) {
    expect((new QuoteCalculator)->lineTax(Money::fromPoisha($taxable), $rate, false)->poisha)->toBe($expected);
})->with([
    '৳1,000 at 15%' => [100000, 1500, 15000],
    '৳0.33 at 15% (4.95 poisha)' => [33, 1500, 5],
    '৳0.03 at 15% (0.45 poisha)' => [3, 1500, 0],
]);

function vatVariant(int $id, int $pricePoisha): VariantSnapshot
{
    return new VariantSnapshot($id, $id, "p-{$id}", "SKU-{$id}", "Item {$id}", "পণ্য {$id}", '', '', null,
        Money::fromPoisha($pricePoisha), Money::fromPoisha($pricePoisha), null, null, true, 1, true, null);
}

function vatQuote(array $lines, int $rate, bool $inclusive, int $discount = 0, int $fee = 6000)
{
    return (new QuoteCalculator)->calculate(new QuoteInput(
        lines: array_map(fn ($l, $i) => new QuoteLineInput(vatVariant($i + 1, $l[0]), $l[1]), $lines, array_keys($lines)),
        area: new DeliveryArea(1, 'Dhanmondi', 'ধানমন্ডি', 47, 'Dhaka', 'ঢাকা', 3, 'Dhaka', 'ঢাকা',
            'inside_dhaka', 'Inside Dhaka', 'ঢাকার ভিতরে', Money::fromPoisha($fee), 1, 2, true),
        paymentMethod: 'cod',
        couponDiscount: Money::fromPoisha($discount),
        couponFreeDelivery: false,
        freeDeliveryThreshold: Money::fromPoisha(999_999_999_99),
        codLimit: Money::fromPoisha(1500000),
        vatRateBp: $rate,
        vatInclusive: $inclusive,
    ));
}

it('keeps the sum of line taxes equal to the tax total, and inclusive mode leaves the grand total alone', function (array $lines, int $rate, int $discount, int $tax) {
    $inc = vatQuote($lines, $rate, true, $discount);
    $exc = vatQuote($lines, $rate, false, $discount);

    $lineTax = fn ($q) => array_sum(array_map(fn ($l) => $l->taxAmount->poisha, $q->lines));
    expect($inc->taxInclusive)->toBeTrue()->and($inc->vatRateBp)->toBe($rate)
        ->and($inc->taxTotal->poisha)->toBe($tax)
        ->and($lineTax($inc))->toBe($inc->taxTotal->poisha)
        ->and($lineTax($exc))->toBe($exc->taxTotal->poisha)
        ->and($inc->grandTotal->poisha)->toBe($inc->subtotal->poisha - $inc->discountTotal->poisha + $inc->deliveryCharge->poisha)
        ->and($exc->grandTotal->poisha)->toBe($exc->subtotal->poisha - $exc->discountTotal->poisha + $exc->deliveryCharge->poisha + $exc->taxTotal->poisha)
        ->and($exc->taxInclusive)->toBeFalse();
})->with([
    'one line at 15%' => [[[115000, 1]], 1500, 0, 15000],
    'three lines, odd prices, 15%' => [[[33333, 3], [1999, 7], [100, 1]], 1500, 0, 13043 + 1825 + 13],
    'with a ৳100 coupon spread over lines' => [[[100000, 1], [50000, 1]], 1500, 10000, 12174 + 6087],
    '5% rate' => [[[21000, 1]], 500, 0, 1000],
    'zero rate' => [[[100000, 2]], 0, 0, 0],
]);
