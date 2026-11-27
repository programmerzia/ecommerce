<?php

use App\Modules\Catalog\Contracts\VariantSnapshot;
use App\Modules\Checkout\Support\Quote;
use App\Modules\Checkout\Support\QuoteCalculator;
use App\Modules\Checkout\Support\QuoteInput;
use App\Modules\Checkout\Support\QuoteLineInput;
use App\Modules\Geo\Contracts\DeliveryArea;
use App\Platform\Money\Money;

/*
| CHK-01: the quote, table-driven, in poisha. The first cases are the storefront's former
| frontend/tests/cart-order-logic.test.mjs (removed in dbf65b91), converted from taka to poisha. Its
| mock had no free-delivery threshold, so those cases run with the threshold out of reach; the same
| baskets with the default ৳2,000 threshold follow.
*/

function quoteVariant(int $id, int $pricePoisha, bool $codAllowed = true): VariantSnapshot
{
    return new VariantSnapshot($id, $id, "p-{$id}", "SKU-{$id}", "Item {$id}", "পণ্য {$id}", '', '', null,
        Money::fromPoisha($pricePoisha), Money::fromPoisha($pricePoisha), null, null, $codAllowed, 1, true, null);
}

function quoteArea(int $feePoisha = 6000, bool $cod = true): DeliveryArea
{
    return new DeliveryArea(1, 'Dhanmondi', 'ধানমন্ডি', 47, 'Dhaka', 'ঢাকা', 3, 'Dhaka', 'ঢাকা',
        'inside_dhaka', 'Inside Dhaka', 'ঢাকার ভিতরে', Money::fromPoisha($feePoisha), 1, 2, $cod);
}

/**
 * @param  list<array{0: int, 1: int, 2?: bool}>  $lines  [price poisha, quantity, cod allowed]
 */
function quoteFor(array $lines, int $fee = 6000, int $discount = 0, bool $freeShip = false, int $threshold = 200000, int $codLimit = 1500000, int $vatBp = 0, bool $zoneCod = true): Quote
{
    return (new QuoteCalculator)->calculate(new QuoteInput(
        lines: array_map(fn ($l, $i) => new QuoteLineInput(quoteVariant($i + 1, $l[0], $l[2] ?? true), $l[1]), $lines, array_keys($lines)),
        area: quoteArea($fee, $zoneCod),
        paymentMethod: 'cod',
        couponDiscount: Money::fromPoisha($discount),
        couponFreeDelivery: $freeShip,
        freeDeliveryThreshold: Money::fromPoisha($threshold),
        codLimit: Money::fromPoisha($codLimit),
        vatRateBp: $vatBp,
    ));
}

const NO_THRESHOLD = 999_999_999_99;

it('computes the totals', function (array $args, array $expected) {
    $q = quoteFor(...$args);

    expect([
        'subtotal' => $q->subtotal->poisha, 'discount' => $q->discountTotal->poisha, 'delivery' => $q->deliveryCharge->poisha,
        'tax' => $q->taxTotal->poisha, 'grand' => $q->grandTotal->poisha,
    ])->toBe($expected);

    // The invariant, every case.
    $sum = fn (string $f) => array_sum(array_map(fn ($l) => $l->{$f}->poisha, $q->lines));
    expect($sum('lineTotal'))->toBe($q->subtotal->poisha)
        ->and($sum('discountAmount'))->toBe($q->discountTotal->poisha)
        ->and($sum('taxAmount'))->toBe($q->taxTotal->poisha)
        ->and($q->subtotal->poisha - $q->discountTotal->poisha + $q->deliveryCharge->poisha + $q->taxTotal->poisha)->toBe($q->grandTotal->poisha);
})->with([
    // Ported from cart-order-logic.test.mjs (threshold out of reach, as in the mock).
    'storefront: subtotal of two lines + ৳60' => [[[[100000, 2], [50000, 1]], 6000, 0, false, NO_THRESHOLD], ['subtotal' => 250000, 'discount' => 0, 'delivery' => 6000, 'tax' => 0, 'grand' => 256000]],
    'storefront: fixed ৳200 coupon' => [[[[200000, 1]], 6000, 20000, false, NO_THRESHOLD], ['subtotal' => 200000, 'discount' => 20000, 'delivery' => 6000, 'tax' => 0, 'grand' => 186000]],
    'storefront: 10% capped at ৳500' => [[[[1000000, 1]], 12000, 50000, false, NO_THRESHOLD], ['subtotal' => 1000000, 'discount' => 50000, 'delivery' => 12000, 'tax' => 0, 'grand' => 962000]],
    'storefront: free-shipping coupon' => [[[[300000, 1]], 12000, 0, true, NO_THRESHOLD], ['subtotal' => 300000, 'discount' => 0, 'delivery' => 0, 'tax' => 0, 'grand' => 300000]],
    // The same baskets with the ৳2,000 threshold (the setting's default).
    'threshold: ৳2,500 ships free' => [[[[100000, 2], [50000, 1]], 6000], ['subtotal' => 250000, 'discount' => 0, 'delivery' => 0, 'tax' => 0, 'grand' => 250000]],
    'threshold: exactly ৳2,000 ships free' => [[[[200000, 1]], 6000, 20000], ['subtotal' => 200000, 'discount' => 20000, 'delivery' => 0, 'tax' => 0, 'grand' => 180000]],
    'threshold: ৳1,999.99 pays the fee' => [[[[199999, 1]], 6000], ['subtotal' => 199999, 'discount' => 0, 'delivery' => 6000, 'tax' => 0, 'grand' => 205999]],
    'outside Dhaka fee ৳120' => [[[[50000, 3]], 12000], ['subtotal' => 150000, 'discount' => 0, 'delivery' => 12000, 'tax' => 0, 'grand' => 162000]],
    'discount larger than the basket is clamped' => [[[[50000, 1]], 6000, 90000], ['subtotal' => 50000, 'discount' => 50000, 'delivery' => 6000, 'tax' => 0, 'grand' => 6000]],
    'VAT 15% after the discount, not on delivery' => [[[[100000, 1], [300000, 1]], 6000, 10000, false, NO_THRESHOLD, 1500000, 1500], ['subtotal' => 400000, 'discount' => 10000, 'delivery' => 6000, 'tax' => 58500, 'grand' => 454500]],
    'VAT rounds half up per line' => [[[[333, 1], [333, 1]], 0, 0, false, NO_THRESHOLD, 1500000, 750], ['subtotal' => 666, 'discount' => 0, 'delivery' => 0, 'tax' => 50, 'grand' => 716]],
    'zero VAT (default) keeps tax zero' => [[[[123456, 7]], 6000, 0, false, NO_THRESHOLD], ['subtotal' => 864192, 'discount' => 0, 'delivery' => 6000, 'tax' => 0, 'grand' => 870192]],
]);

it('spreads the discount over the lines in proportion, to the poisha', function () {
    $q = quoteFor([[100000, 1], [300000, 1]], discount: 10000);
    expect(array_map(fn ($l) => $l->discountAmount->poisha, $q->lines))->toBe([2500, 7500]);

    $calc = new QuoteCalculator;
    expect($calc->allocate(100, [1, 1, 1]))->toBe([34, 33, 33])
        ->and($calc->allocate(1, [5, 5, 5]))->toBe([1, 0, 0])
        ->and($calc->allocate(2, [1, 10, 1]))->toBe([0, 2, 0])
        ->and($calc->allocate(0, [10, 20]))->toBe([0, 0])
        ->and($calc->allocate(7, [0, 0]))->toBe([0, 0])
        ->and(array_sum($calc->allocate(99_999_999_999, [99_999_999_999, 1, 33_333_333_333])))->toBe(99_999_999_999);
});

it('per-line tax uses the discounted line value', function () {
    $q = quoteFor([[100000, 1], [300000, 1]], discount: 10000, vatBp: 1500);
    expect(array_map(fn ($l) => $l->taxAmount->poisha, $q->lines))->toBe([14625, 43875]);
});

it('says when and why COD is unavailable', function (array $args, array $reasons) {
    expect(quoteFor(...$args)->codUnavailableReasons)->toBe($reasons);
})->with([
    'available' => [[[[100000, 1]]], []],
    'zone without COD' => [[[[100000, 1]], 6000, 0, false, 200000, 1500000, 0, false], [Quote::COD_ZONE]],
    'a product without COD' => [[[[100000, 1], [5000, 1, false]]], [Quote::COD_PRODUCT]],
    'grand total exactly at the limit is allowed' => [[[[1500000, 1]], 6000, 0, false, NO_THRESHOLD - 1, 1506000], []],
    'grand total one poisha over the limit' => [[[[1500000, 1]], 6000, 0, false, NO_THRESHOLD - 1, 1505999], [Quote::COD_ORDER_VALUE]],
    'all three, in rule order' => [[[[2000000, 1, false]], 6000, 0, false, 200000, 1500000, 0, false], [Quote::COD_ZONE, Quote::COD_PRODUCT, Quote::COD_ORDER_VALUE]],
]);

it('reports why delivery is free, the ETA and the item count', function () {
    $q = quoteFor([[100000, 2], [50000, 3]]);
    expect($q->freeDeliveryReason)->toBe(Quote::FREE_DELIVERY_THRESHOLD)
        ->and($q->itemCount)->toBe(5)
        ->and([$q->area->etaMinDays, $q->area->etaMaxDays])->toBe([1, 2])
        ->and(quoteFor([[1000, 1]], freeShip: true)->freeDeliveryReason)->toBe(Quote::FREE_DELIVERY_COUPON)
        ->and(quoteFor([[1000, 1]])->freeDeliveryReason)->toBeNull();
});

it('refuses an empty basket or a non-positive quantity', function (array $lines) {
    quoteFor($lines);
})->with([[[]], [[[1000, 0]]]])->throws(InvalidArgumentException::class);

it('spreads a scoped coupon discount over the eligible lines only (PRM-02)', function (array $eligible, int $discount, array $shares) {
    $q = (new QuoteCalculator)->calculate(new QuoteInput(
        lines: [new QuoteLineInput(quoteVariant(1, 100000), 1), new QuoteLineInput(quoteVariant(2, 33333), 3), new QuoteLineInput(quoteVariant(3, 50000), 1)],
        area: quoteArea(),
        paymentMethod: 'cod',
        couponDiscount: Money::fromPoisha($discount),
        couponFreeDelivery: false,
        freeDeliveryThreshold: Money::fromPoisha(NO_THRESHOLD),
        codLimit: Money::fromPoisha(1500000),
        vatRateBp: 750,
        couponEligibleVariantIds: $eligible,
    ));

    expect(array_map(fn ($l) => $l->discountAmount->poisha, $q->lines))->toBe($shares)
        ->and($q->discountTotal->poisha)->toBe(array_sum($shares))
        ->and($q->grandTotal->poisha)->toBe($q->subtotal->poisha - $q->discountTotal->poisha + $q->deliveryCharge->poisha + $q->taxTotal->poisha);
})->with([
    'one line' => [[2], 10000, [0, 10000, 0]],
    'two lines in proportion 2:1' => [[1, 3], 15001, [10001, 0, 5000]],
    'clamped to the eligible subtotal' => [[3], 99999999, [0, 0, 50000]],
    'every line (largest remainder)' => [[1, 2, 3], 3, [1, 1, 1]],
]);
