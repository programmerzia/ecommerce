<?php

require_once __DIR__.'/PromotionHelpers.php';

use App\Modules\Promotions\Models\Coupon;
use Illuminate\Support\Facades\DB;

/* Admin coupon tools: sort, usage stats, redemptions, duplicate, bulk generate. */

/** Places a COD order with the coupon as a guest (phone from orderBody) and returns the order. */
function orderWithCoupon(int $variantId, string $code, string $seed, string $phone): array
{
    addLine(asGuest($seed), $variantId, 1);
    applyCode(asGuest($seed), $code)->assertOk();

    return placeOrderFor(asGuest($seed), [], 'Dhanmondi', ['customer' => ['phone' => $phone]])->assertCreated()->json('data.order');
}

describe('sort', function () {
    it('sorts the list by a whitelisted column and refuses the rest', function () {
        actingAsStaff('admin');
        makeCoupon(['code' => 'BBB']);
        makeCoupon(['code' => 'AAA']);
        makeCoupon(['code' => 'CCC', 'used_count' => 3]);
        $codes = fn (string $qs) => array_column($this->getJson('/api/v1/admin/coupons'.$qs)->assertOk()->json('data'), 'code');

        expect($codes(''))->toBe(['CCC', 'AAA', 'BBB'])   // newest first by default
            ->and($codes('?sort=code'))->toBe(['AAA', 'BBB', 'CCC'])
            ->and($codes('?sort=-code'))->toBe(['CCC', 'BBB', 'AAA'])
            ->and($codes('?sort=-used_count,code'))->toBe(['CCC', 'AAA', 'BBB']);
        $this->getJson('/api/v1/admin/coupons?sort=value;drop')->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED')->assertJsonValidationErrors('sort', 'errors');
        $this->getJson('/api/v1/admin/coupons?sort=a,b,c,d')->assertStatus(422);
    });
});

describe('usage stats and redemptions', function () {
    it('counts the uses and the discount given, and lists the redemptions with order and phone', function () {
        [$v] = stockedVariants([20]);
        $coupon = makeCoupon(['code' => 'SAVE200']);
        $one = orderWithCoupon($v, 'SAVE200', 'a', '01711000001');
        $two = orderWithCoupon($v, 'SAVE200', 'b', '01711000002');
        $staff = actingAsStaff('admin');

        $row = $this->getJson('/api/v1/admin/coupons')->assertOk()->json('data.0');
        expect($row['redeemed_count'])->toBe(2)->and($row['total_discount'])->toBe(['amount' => 40000, 'currency' => 'BDT']);

        $list = $this->getJson("/api/v1/admin/coupons/{$coupon->id}/redemptions")->assertOk();
        expect($list->json('meta.total'))->toBe(2)
            ->and(array_column($list->json('data'), 'order_number'))->toBe([$two['order_number'], $one['order_number']])
            ->and($list->json('data.1'))->toMatchArray([
                'order_id' => $one['id'], 'customer_phone' => '8801711000001', 'state' => 'active',
                'discount_amount' => ['amount' => 20000, 'currency' => 'BDT'],
            ]);

        // Cancelling gives the use back: the stats and the state follow.
        cartCall('POST', '/orders/cancel', ['Idempotency-Key' => 'c1'], ['order_number' => $one['order_number'], 'phone' => '01711000001', 'reason' => 'Changed my mind'])->assertOk();
        $this->actingAs($staff, 'staff');
        expect($this->getJson("/api/v1/admin/coupons/{$coupon->id}")->json('data.redeemed_count'))->toBe(1)
            ->and($this->getJson("/api/v1/admin/coupons/{$coupon->id}")->json('data.total_discount.amount'))->toBe(20000);
        expect(array_column($this->getJson("/api/v1/admin/coupons/{$coupon->id}/redemptions?state=released")->json('data'), 'order_number'))->toBe([$one['order_number']])
            ->and(array_column($this->getJson("/api/v1/admin/coupons/{$coupon->id}/redemptions?state=active&sort=discount_amount")->json('data'), 'order_number'))->toBe([$two['order_number']]);
    });

    it('shows zero for a coupon nobody used, on create and show', function () {
        actingAsStaff('admin');
        $data = $this->postJson('/api/v1/admin/coupons', ['code' => 'NEW', 'name_en' => 'N', 'name_bn' => 'ন', 'type' => 'free_delivery'])->assertCreated()->json('data');

        expect($data['redeemed_count'])->toBe(0)->and($data['total_discount'])->toBe(['amount' => 0, 'currency' => 'BDT']);
        $this->getJson("/api/v1/admin/coupons/{$data['id']}/redemptions")->assertOk()->assertJsonPath('meta.total', 0);
    });

    it('needs coupons.view and refuses an unknown coupon', function () {
        $coupon = makeCoupon();
        actingAsStaff('inventory-manager');
        $this->getJson("/api/v1/admin/coupons/{$coupon->id}/redemptions")->assertForbidden();
        actingAsStaff('admin');
        $this->getJson('/api/v1/admin/coupons/99999/redemptions')->assertNotFound();
    });
});

describe('duplicate', function () {
    it('copies the terms and scopes into an inactive coupon with no uses and a free code', function () {
        [$v] = stockedVariants([1]);
        $coupon = makeCoupon(['code' => 'EID10', 'used_count' => 4, 'products' => [productOf($v)], 'usage_limit' => 50]);
        actingAsStaff('admin');

        $copy = $this->postJson("/api/v1/admin/coupons/{$coupon->id}/duplicate")->assertCreated()->json('data');
        $again = $this->postJson("/api/v1/admin/coupons/{$coupon->id}/duplicate")->assertCreated()->json('data');
        $named = $this->postJson("/api/v1/admin/coupons/{$coupon->id}/duplicate", ['code' => 'ramadan'])->assertCreated()->json('data');

        expect($copy)->toMatchArray(['code' => 'EID10-COPY', 'is_active' => false, 'used_count' => 0, 'usage_limit' => 50, 'product_ids' => [productOf($v)]])
            ->and($again['code'])->toBe('EID10-COPY2')->and($named['code'])->toBe('RAMADAN')
            ->and(DB::table('audit_logs')->where('action', 'coupon.duplicated')->count())->toBe(3);
        $this->postJson("/api/v1/admin/coupons/{$coupon->id}/duplicate", ['code' => 'EID10'])->assertStatus(422)->assertJsonValidationErrors('code', 'errors');
    });

    it('needs coupons.manage', function () {
        $coupon = makeCoupon();
        actingAsStaff('order-manager');
        $this->postJson("/api/v1/admin/coupons/{$coupon->id}/duplicate")->assertForbidden();
    });
});

describe('bulk generate', function () {
    it('creates the asked number of coupons with unique prefixed codes and the shared terms', function () {
        actingAsStaff('admin');

        $res = $this->postJson('/api/v1/admin/coupons/bulk-generate', [
            'prefix' => 'vip', 'count' => 25, 'name_en' => 'VIP', 'name_bn' => 'ভিআইপি', 'type' => 'fixed', 'value' => 10000,
            'usage_limit' => 1, 'is_public' => false,
        ])->assertCreated();
        $codes = array_column($res->json('data'), 'code');

        expect($codes)->toHaveCount(25)->and(array_unique($codes))->toHaveCount(25)
            ->and(collect($codes)->every(fn ($c) => preg_match('/^VIP-[A-Z2-9]{8}$/', $c) === 1))->toBeTrue()
            ->and(Coupon::query()->where('code', 'like', 'VIP-%')->where('usage_limit', 1)->where('is_public', false)->count())->toBe(25)
            ->and($res->json('data.0.value.amount'))->toBe(10000)
            ->and(DB::table('audit_logs')->where('action', 'coupon.bulk_generated')->count())->toBe(1);
    });

    it('validates the count, the prefix and the shared terms, and needs coupons.manage', function (array $overrides, string $field) {
        actingAsStaff('admin');

        $this->postJson('/api/v1/admin/coupons/bulk-generate', array_replace(['prefix' => 'VIP', 'count' => 3, 'name_en' => 'V', 'name_bn' => 'ভি', 'type' => 'fixed', 'value' => 100], $overrides))
            ->assertStatus(422)->assertJsonValidationErrors($field, 'errors');
    })->with([
        'more than 500' => [['count' => 501], 'count'],
        'none' => [['count' => 0], 'count'],
        'bad prefix' => [['prefix' => 'a b'], 'prefix'],
        'fixed without value' => [['value' => null], 'value'],
    ]);

    it('is refused without the permission', function () {
        actingAsStaff('order-manager');
        $this->postJson('/api/v1/admin/coupons/bulk-generate', ['prefix' => 'VIP', 'count' => 1, 'name_en' => 'V', 'name_bn' => 'ভি', 'type' => 'free_delivery'])->assertForbidden();
    });
});
