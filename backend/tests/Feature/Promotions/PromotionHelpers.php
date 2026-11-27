<?php

require_once __DIR__.'/../Orders/OrderHelpers.php';

use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponScope;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;

/**
 * A coupon row written directly (the admin API has its own tests). Money keys in poisha. Defaults: fixed ৳200, no
 * limits, active. `products` / `categories` add scope rows.
 */
function makeCoupon(array $attrs = []): Coupon
{
    $products = $attrs['products'] ?? [];
    $categories = $attrs['categories'] ?? [];
    $usedCount = $attrs['used_count'] ?? 0;
    unset($attrs['products'], $attrs['categories'], $attrs['used_count']);
    foreach (['value', 'max_discount_amount', 'min_order_amount'] as $money) {
        if (isset($attrs[$money]) && is_int($attrs[$money])) {
            $attrs[$money] = Money::fromPoisha($attrs[$money]);
        }
    }

    $coupon = Coupon::query()->create($attrs + [
        'code' => 'SAVE200', 'name_en' => '৳200 off', 'name_bn' => '২০০ টাকা ছাড়', 'type' => 'fixed', 'value' => Money::fromPoisha(20000),
        'min_order_amount' => Money::zero(), 'is_active' => true,
    ]);
    if ($usedCount > 0) {
        DB::table('coupons')->where('id', $coupon->id)->update(['used_count' => $usedCount]);
    }
    foreach ($products as $id) {
        CouponScope::query()->create(['coupon_id' => $coupon->id, 'scope_type' => 'product', 'scope_id' => $id]);
    }
    foreach ($categories as $id) {
        CouponScope::query()->create(['coupon_id' => $coupon->id, 'scope_type' => 'category', 'scope_id' => $id]);
    }

    return $coupon->refresh();
}

function applyCode(array $headers, string $code): TestResponse
{
    return cartCall('POST', '/cart/coupon', $headers, ['code' => $code]);
}

function productOf(int $variantId): int
{
    return (int) DB::table('product_variants')->where('id', $variantId)->value('product_id');
}

function usedCount(string $code): int
{
    return (int) DB::table('coupons')->where('code', $code)->value('used_count');
}
