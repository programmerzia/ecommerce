<?php

use App\Modules\Promotions\Enums\CouponType;
use App\Modules\Promotions\Support\CouponLine;
use App\Modules\Promotions\Support\CouponRules;
use App\Modules\Promotions\Support\CouponTerms;
use App\Platform\Money\Money;
use Carbon\CarbonImmutable;
use Tests\TestCase;

/*
| PRM-02: the coupon rules, table-driven, in poisha. Pure: the clock and the facts (ordered before, own uses) are
| passed in. The app is booted only for __() (no database).
*/

uses(TestCase::class);

const NOW = '2026-12-01 12:00:00';

/** @param  array<string, mixed>  $overrides */
function terms(CouponType $type, array $overrides = []): CouponTerms
{
    $money = fn ($v) => $v === null ? null : Money::fromPoisha($v);

    return new CouponTerms(
        code: 'TEST',
        type: $type,
        isActive: $overrides['active'] ?? true,
        value: $money($overrides['value'] ?? ($type === CouponType::Fixed ? 20000 : null)),
        valueBps: $overrides['bps'] ?? ($type === CouponType::Percentage ? 1000 : null),
        maxDiscount: $money($overrides['cap'] ?? null),
        minOrderAmount: $money($overrides['min'] ?? 0),
        usageLimit: $overrides['limit'] ?? null,
        usedCount: $overrides['used'] ?? 0,
        usageLimitPerCustomer: $overrides['per_customer'] ?? null,
        firstOrderOnly: $overrides['first_order'] ?? false,
        startsAt: isset($overrides['starts']) ? CarbonImmutable::parse($overrides['starts']) : null,
        endsAt: isset($overrides['ends']) ? CarbonImmutable::parse($overrides['ends']) : null,
        productIds: $overrides['products'] ?? [],
        categoryIds: $overrides['categories'] ?? [],
    );
}

/**
 * Three lines: variant 1 (product 10, category chain [1, 5]) ৳1,000; variant 2 (product 20, [2]) ৳333.33 x 3;
 * variant 3 (product 30, [1, 6]) ৳500. Subtotal 249999.
 *
 * @return list<CouponLine>
 */
function basket(): array
{
    return [
        new CouponLine(1, 10, Money::fromPoisha(100000), [1, 5]),
        new CouponLine(2, 20, Money::fromPoisha(99999), [2]),
        new CouponLine(3, 30, Money::fromPoisha(50000), [1, 6]),
    ];
}

function judge(?CouponTerms $t, ?array $lines = null, ?bool $orderedBefore = null, ?int $ownUses = null, string $now = NOW)
{
    $lines ??= basket();
    $subtotal = array_reduce($lines, fn (Money $c, CouponLine $l) => $c->plus($l->lineTotal), Money::zero());

    return (new CouponRules)->evaluate($t, $lines, $subtotal, CarbonImmutable::parse($now), $orderedBefore, $ownUses);
}

it('computes the discount', function (CouponTerms $t, int $discount, ?array $eligible, bool $freeDelivery = false) {
    $r = judge($t);

    expect($r->valid)->toBeTrue()
        ->and($r->errorCode)->toBeNull()
        ->and($r->discount->poisha)->toBe($discount)
        ->and($r->eligibleVariantIds)->toBe($eligible)
        ->and($r->freeDelivery)->toBe($freeDelivery);
})->with([
    'fixed ৳200 on the whole cart' => [terms(CouponType::Fixed), 20000, null],
    'fixed above the subtotal is capped at it' => [terms(CouponType::Fixed, ['value' => 999999999]), 249999, null],
    '10% of 249999 rounds half up to 25000' => [terms(CouponType::Percentage), 25000, null],
    '7.5% of 249999 = 18749.925 -> 18750' => [terms(CouponType::Percentage, ['bps' => 750]), 18750, null],
    '10% capped at ৳150' => [terms(CouponType::Percentage, ['cap' => 15000]), 15000, null],
    'cap above the percentage changes nothing' => [terms(CouponType::Percentage, ['cap' => 99999999]), 25000, null],
    '100% is the whole subtotal' => [terms(CouponType::Percentage, ['bps' => 10000]), 249999, null],
    'free delivery: no item discount' => [terms(CouponType::FreeDelivery), 0, null, true],
    'product scope: only product 20 (99999 x 10%)' => [terms(CouponType::Percentage, ['products' => [20]]), 10000, [2]],
    'category scope: an ancestor matches lines 1 and 3' => [terms(CouponType::Percentage, ['categories' => [1]]), 15000, [1, 3]],
    'category scope: a leaf matches line 3 only' => [terms(CouponType::Fixed, ['categories' => [6]]), 20000, [3]],
    'fixed scoped is capped at the eligible subtotal' => [terms(CouponType::Fixed, ['value' => 80000, 'categories' => [6]]), 50000, [3]],
    'product and category scopes add up' => [terms(CouponType::Percentage, ['products' => [20], 'categories' => [5]]), 20000, [1, 2]],
    'scoped free delivery' => [terms(CouponType::FreeDelivery, ['products' => [30]]), 0, [3], true],
    'minimum spend met exactly' => [terms(CouponType::Fixed, ['min' => 249999]), 20000, null],
    'inside the window' => [terms(CouponType::Fixed, ['starts' => '2026-12-01 12:00:00', 'ends' => '2026-12-01 12:00:01']), 20000, null],
    'uses left' => [terms(CouponType::Fixed, ['limit' => 3, 'used' => 2]), 20000, null],
    'first order, never ordered' => [terms(CouponType::Fixed, ['first_order' => true]), 20000, null],
    'per customer: one use left' => [terms(CouponType::Fixed, ['per_customer' => 2]), 20000, null],
]);

it('rejects with its own code', function (?CouponTerms $t, string $code, array $facts = []) {
    $r = judge($t, null, $facts['ordered'] ?? null, $facts['uses'] ?? null);

    expect($r->valid)->toBeFalse()
        ->and($r->errorCode)->toBe($code)
        ->and($r->message)->not->toBeEmpty()
        ->and($r->discount->isZero())->toBeTrue()
        ->and($r->freeDelivery)->toBeFalse();
})->with([
    'unknown code' => [null, 'COUPON_INVALID'],
    'switched off' => [terms(CouponType::Fixed, ['active' => false]), 'COUPON_INVALID'],
    'starts in a second' => [terms(CouponType::Fixed, ['starts' => '2026-12-01 12:00:01']), 'COUPON_NOT_STARTED'],
    'ended at this second' => [terms(CouponType::Fixed, ['ends' => NOW]), 'COUPON_EXPIRED'],
    'fully used' => [terms(CouponType::Fixed, ['limit' => 3, 'used' => 3]), 'COUPON_USAGE_LIMIT'],
    'first order only, ordered before' => [terms(CouponType::Fixed, ['first_order' => true]), 'COUPON_FIRST_ORDER_ONLY', ['ordered' => true]],
    'per customer limit reached' => [terms(CouponType::Fixed, ['per_customer' => 1]), 'COUPON_CUSTOMER_LIMIT', ['uses' => 1]],
    'scope matches no line' => [terms(CouponType::Percentage, ['products' => [99], 'categories' => [42]]), 'COUPON_NOT_APPLICABLE'],
    'minimum spend missed by one poisha' => [terms(CouponType::Fixed, ['min' => 250000]), 'COUPON_MIN_SPEND'],
    'inactive beats expired' => [terms(CouponType::Fixed, ['active' => false, 'ends' => '2020-01-01']), 'COUPON_INVALID'],
    'expired beats fully used' => [terms(CouponType::Fixed, ['ends' => '2020-01-01', 'limit' => 1, 'used' => 1]), 'COUPON_EXPIRED'],
    'fully used beats min spend' => [terms(CouponType::Fixed, ['limit' => 1, 'used' => 1, 'min' => 99999999]), 'COUPON_USAGE_LIMIT'],
]);

it('skips the per-person rules when the person is not known yet', function () {
    expect(judge(terms(CouponType::Fixed, ['first_order' => true]), orderedBefore: null)->valid)->toBeTrue()
        ->and(judge(terms(CouponType::Fixed, ['per_customer' => 1]), ownUses: null)->valid)->toBeTrue()
        ->and(judge(terms(CouponType::Fixed, ['first_order' => true]), orderedBefore: false)->valid)->toBeTrue();
});

it('reports the figures behind a missed minimum spend', function () {
    $r = judge(terms(CouponType::Fixed, ['min' => 300000]));

    expect($r->details['min_order_amount']->poisha)->toBe(300000)
        ->and($r->details['short_by']->poisha)->toBe(50001);
});

it('never gives more than the eligible subtotal or less than zero, whatever the terms', function () {
    foreach ([0, 1, 9999, 10000] as $bps) {
        foreach ([null, 1, 50000] as $cap) {
            foreach ([[], [20], [99]] as $products) {
                $r = judge(terms(CouponType::Percentage, ['bps' => $bps, 'cap' => $cap, 'products' => $products]));
                if (! $r->valid) {
                    expect($r->errorCode)->toBe('COUPON_NOT_APPLICABLE');

                    continue;
                }
                $base = $products === [] ? 249999 : 99999;
                expect($r->discount->poisha)->toBeGreaterThanOrEqual(0)->toBeLessThanOrEqual(min($base, $cap ?? PHP_INT_MAX));
            }
        }
    }
});

it('gives nothing on an empty basket', function () {
    expect(judge(terms(CouponType::Fixed), [])->errorCode)->toBe('COUPON_NOT_APPLICABLE');
});
