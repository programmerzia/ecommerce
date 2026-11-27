<?php

use App\Modules\Promotions\Database\Seeders\DemoCouponSeeder;

require_once __DIR__.'/PromotionHelpers.php';

it('lists only public coupons usable now, ending soonest first, without limits or usage', function () {
    $this->travelTo('2026-12-01 12:00:00');
    makeCoupon(['code' => 'OPEN', 'is_public' => true, 'usage_limit' => 100, 'used_count' => 7, 'usage_limit_per_customer' => 1]);
    makeCoupon(['code' => 'SOON', 'is_public' => true, 'ends_at' => '2026-12-03 00:00:00', 'type' => 'percentage', 'value' => null, 'value_bps' => 1000, 'max_discount_amount' => 50000, 'min_order_amount' => 300000, 'products' => [1]]);
    makeCoupon(['code' => 'LATER', 'is_public' => true, 'ends_at' => '2026-12-20 00:00:00']);
    makeCoupon(['code' => 'PRIVATE']);
    makeCoupon(['code' => 'OFF', 'is_public' => true, 'is_active' => false]);
    makeCoupon(['code' => 'NOTYET', 'is_public' => true, 'starts_at' => '2026-12-02 00:00:00']);
    makeCoupon(['code' => 'OVER', 'is_public' => true, 'ends_at' => '2026-12-01 12:00:00']);
    makeCoupon(['code' => 'GONE', 'is_public' => true, 'usage_limit' => 1, 'used_count' => 1]);

    $data = $this->getJson('/api/v1/coupons')->assertOk()->json('data');

    expect(array_column($data, 'code'))->toBe(['SOON', 'LATER', 'OPEN'])
        ->and($data[0])->toBe([
            'code' => 'SOON', 'name_en' => '৳200 off', 'name_bn' => '২০০ টাকা ছাড়', 'description_en' => null, 'description_bn' => null,
            'type' => 'percentage', 'value' => null, 'value_bps' => 1000, 'max_discount_amount' => ['amount' => 50000, 'currency' => 'BDT'],
            'min_order_amount' => ['amount' => 300000, 'currency' => 'BDT'], 'first_order_only' => false, 'restricted' => true,
            'starts_at' => null, 'ends_at' => '2026-12-03T00:00:00+00:00',
        ])
        ->and($data[2])->not->toHaveKeys(['usage_limit', 'used_count', 'usage_limit_per_customer', 'id', 'is_active']);
});

it('needs no sign-in and answers an empty list when there is nothing', function () {
    $this->getJson('/api/v1/coupons')->assertOk()->assertJsonPath('data', []);
});

it('seeds the three demo coupons once, as public ones', function () {
    $this->travelTo('2026-12-01 12:00:00');
    $this->seed(DemoCouponSeeder::class);
    $this->seed(DemoCouponSeeder::class);

    expect(array_column($this->getJson('/api/v1/coupons')->assertOk()->json('data'), 'code'))->toEqualCanonicalizing(['WELCOME200', 'EID10', 'FREESHIP']);
});
