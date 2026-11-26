<?php

use App\Platform\Money\Money;
use App\Platform\Support\BdPhone;

it('round-trips decimal strings without touching floats', function (string $decimal, int $poisha, string $canonical) {
    $money = Money::fromDecimal($decimal);

    expect($money->poisha)->toBe($poisha)
        ->and($money->toDecimal())->toBe($canonical);
})->with([
    ['1450', 145000, '1450.00'],
    ['1450.5', 145050, '1450.50'],
    ['0.07', 7, '0.07'],
    ['-20.00', -2000, '-20.00'],
    ['9999999999.99', 999999999999, '9999999999.99'],
]);

it('rejects anything that is not a plain two-decimal amount', function (string $bad) {
    Money::fromDecimal($bad);
})->with(['', 'abc', '1.234', '1,450.00', '1e3'])->throws(InvalidArgumentException::class);

it('does arithmetic in poisha', function () {
    $price = Money::fromDecimal('2890.00');

    expect($price->times(2)->toDecimal())->toBe('5780.00')
        ->and($price->plus(Money::fromPoisha(12000))->minus(Money::fromDecimal('200'))->toDecimal())->toBe('2810.00')
        // 0.1 + 0.2 is exactly 0.30 here, unlike with floats.
        ->and(Money::fromDecimal('0.10')->plus(Money::fromDecimal('0.20'))->equals(Money::fromDecimal('0.30')))->toBeTrue();
});

it('takes percentages in basis points and rounds half up to the poisha', function () {
    expect(Money::fromDecimal('36990.00')->percentage(1000)->toDecimal())->toBe('3699.00')  // 10%
        ->and(Money::fromDecimal('0.05')->percentage(5000)->poisha)->toBe(3)                // 2.5 -> 3
        ->and(Money::fromDecimal('99.99')->percentage(750)->toDecimal())->toBe('7.50');     // 7.5% of 99.99 = 7.49925
});

it('serializes as integer poisha with the currency', function () {
    expect(json_encode(Money::fromDecimal('60.00')))->toBe('{"amount":6000,"currency":"BDT"}');
});

it('normalizes Bangladeshi mobile numbers to one canonical form', function (string $input, ?string $expected) {
    expect(BdPhone::normalize($input))->toBe($expected);
})->with([
    ['01711223344', '8801711223344'],
    ['+880 1711-223344', '8801711223344'],
    ['8801711223344', '8801711223344'],
    ['1711223344', '8801711223344'],
    ['01211223344', null],   // 012 is not a mobile prefix
    ['0171122334', null],    // too short
    ['hello', null],
]);
