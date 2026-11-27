<?php

namespace App\Modules\Promotions\Database\Seeders;

use App\Modules\Promotions\Models\Coupon;
use App\Platform\Money\Money;
use Illuminate\Database\Seeder;
use RuntimeException;

/**
 * The storefront's former mock coupons (frontend/src/data/mock-coupons.ts) as real, public coupons, for local
 * development of the offers page and the cart. Not called from DatabaseSeeder; refuses production; a code that
 * exists is left as it is.
 *
 *   php artisan db:seed --class='App\Modules\Promotions\Database\Seeders\DemoCouponSeeder'
 */
class DemoCouponSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('production')) {
            throw new RuntimeException('DemoCouponSeeder must not run in production.');
        }

        $ends = now()->setDate(2026, 12, 31)->endOfDay();
        $coupons = [
            ['code' => 'WELCOME200', 'name_en' => '৳200 off your first order', 'name_bn' => 'প্রথম অর্ডারে ২০০ টাকা ছাড়',
                'description_en' => '৳200 OFF on your first purchase above ৳1,500', 'description_bn' => '১,৫০০ টাকার অধিক অর্ডারে ২০০ টাকা নিশ্চিত ছাড়',
                'type' => 'fixed', 'value' => Money::fromPoisha(20000), 'min_order_amount' => Money::fromPoisha(150000),
                'first_order_only' => true, 'usage_limit_per_customer' => 1],
            ['code' => 'EID10', 'name_en' => '10% off up to ৳500', 'name_bn' => '১০% ছাড় (সর্বোচ্চ ৫০০ টাকা)',
                'description_en' => '10% OFF up to ৳500 on orders above ৳3,000', 'description_bn' => '৩,০০০ টাকার অধিক অর্ডারে ১০% ছাড় (সর্বোচ্চ ৫০০ টাকা)',
                'type' => 'percentage', 'value_bps' => 1000, 'max_discount_amount' => Money::fromPoisha(50000), 'min_order_amount' => Money::fromPoisha(300000)],
            ['code' => 'FREESHIP', 'name_en' => 'Free delivery', 'name_bn' => 'ফ্রি ডেলিভারি',
                'description_en' => 'Free Nationwide Delivery on orders above ৳2,500', 'description_bn' => '২,৫০০ টাকার অধিক অর্ডারে ফ্রি ডেলিভারি',
                'type' => 'free_delivery', 'min_order_amount' => Money::fromPoisha(250000)],
        ];

        foreach ($coupons as $c) {
            Coupon::query()->firstOrCreate(['code' => $c['code']], $c + ['is_public' => true, 'is_active' => true, 'ends_at' => $ends]);
        }
    }
}
