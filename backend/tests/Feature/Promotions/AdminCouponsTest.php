<?php

require_once __DIR__.'/PromotionHelpers.php';

use App\Modules\Promotions\Models\Coupon;
use Illuminate\Support\Facades\DB;

function couponBody(array $overrides = []): array
{
    return array_replace([
        'code' => 'eid10', 'name_en' => '10% off up to ৳500', 'name_bn' => '১০% ছাড়', 'description_en' => 'On orders above ৳3,000',
        'description_bn' => '৩,০০০ টাকার অধিক অর্ডারে', 'type' => 'percentage', 'value_bps' => 1000, 'max_discount_amount' => 50000,
        'min_order_amount' => 300000, 'usage_limit' => 100, 'usage_limit_per_customer' => 1, 'is_public' => true,
        'starts_at' => '2026-11-01T00:00:00+06:00', 'ends_at' => '2026-12-31T23:59:59+06:00',
    ], $overrides);
}

describe('create', function () {
    it('creates a coupon, upper-cases the code and audits it', function () {
        actingAsStaff('admin');

        $data = $this->postJson('/api/v1/admin/coupons', couponBody())->assertCreated()->json('data');

        expect($data)->toMatchArray([
            'code' => 'EID10', 'type' => 'percentage', 'value' => null, 'value_bps' => 1000,
            'max_discount_amount' => ['amount' => 50000, 'currency' => 'BDT'], 'min_order_amount' => ['amount' => 300000, 'currency' => 'BDT'],
            'usage_limit' => 100, 'usage_limit_per_customer' => 1, 'used_count' => 0, 'first_order_only' => false, 'is_public' => true,
            'is_active' => true, 'product_ids' => [], 'category_ids' => [],
        ]);
        expect(DB::table('coupons')->value('min_order_amount'))->toBe('3000.00')
            ->and(DB::table('audit_logs')->where('action', 'coupon.created')->count())->toBe(1);
    });

    it('creates fixed and free-delivery coupons with product and category scopes', function () {
        [$v] = stockedVariants([1]);
        $product = productOf($v);
        $category = (int) DB::table('categories')->value('id');
        actingAsStaff('admin');

        $fixed = $this->postJson('/api/v1/admin/coupons', couponBody(['code' => 'WELCOME200', 'type' => 'fixed', 'value' => 20000, 'value_bps' => null, 'max_discount_amount' => null, 'first_order_only' => true, 'product_ids' => [$product], 'category_ids' => [$category]]))
            ->assertCreated()->json('data');
        $free = $this->postJson('/api/v1/admin/coupons', couponBody(['code' => 'FREESHIP', 'type' => 'free_delivery', 'value_bps' => null, 'max_discount_amount' => null]))
            ->assertCreated()->json('data');

        expect($fixed['value'])->toBe(['amount' => 20000, 'currency' => 'BDT'])->and($fixed['product_ids'])->toBe([$product])
            ->and($fixed['category_ids'])->toBe([$category])->and($fixed['first_order_only'])->toBeTrue()
            ->and($free['value'])->toBeNull()->and($free['value_bps'])->toBeNull();
    });

    it('validates the type-specific fields, the window, uniqueness and the scope ids', function (array $overrides, string $field) {
        actingAsStaff('admin');
        makeCoupon(['code' => 'TAKEN']);

        $this->postJson('/api/v1/admin/coupons', couponBody($overrides))->assertStatus(422)
            ->assertJsonPath('code', 'VALIDATION_FAILED')->assertJsonValidationErrors($field, 'errors');
    })->with([
        'fixed without value' => [['type' => 'fixed', 'value_bps' => null, 'max_discount_amount' => null], 'value'],
        'percentage without bps' => [['value_bps' => null], 'value_bps'],
        'percentage above 100%' => [['value_bps' => 10001], 'value_bps'],
        'value on a percentage' => [['value' => 100], 'value'],
        'bps on a fixed' => [['type' => 'fixed', 'value' => 100, 'max_discount_amount' => null], 'value_bps'],
        'cap on free delivery' => [['type' => 'free_delivery', 'value_bps' => null], 'max_discount_amount'],
        'ends before it starts' => [['ends_at' => '2026-10-01T00:00:00+06:00'], 'ends_at'],
        'duplicate code, any case' => [['code' => 'taken'], 'code'],
        'bad characters' => [['code' => 'EID 10'], 'code'],
        'unknown type' => [['type' => 'bogo'], 'type'],
        'unknown product' => [['product_ids' => [999999]], 'product_ids'],
        'unknown category' => [['category_ids' => [999999]], 'category_ids'],
        'money as decimal' => [['min_order_amount' => '30.5'], 'min_order_amount'],
    ]);
});

describe('list and show', function () {
    it('lists with filters and pagination', function () {
        $this->travelTo('2026-12-01 12:00:00');
        makeCoupon(['code' => 'LIVE', 'is_public' => true]);
        makeCoupon(['code' => 'OFF', 'is_active' => false]);
        makeCoupon(['code' => 'LATER', 'starts_at' => '2026-12-10 00:00:00']);
        makeCoupon(['code' => 'OVER', 'ends_at' => '2026-11-30 00:00:00']);
        makeCoupon(['code' => 'GONE', 'usage_limit' => 2, 'used_count' => 2]);
        makeCoupon(['code' => 'PCT', 'type' => 'percentage', 'value' => null, 'value_bps' => 500, 'name_en' => 'Winter sale']);
        actingAsStaff('admin');

        $codes = fn (string $query) => collect($this->getJson('/api/v1/admin/coupons'.$query)->assertOk()->json('data'))->pluck('code')->all();

        expect($codes(''))->toBe(['PCT', 'GONE', 'OVER', 'LATER', 'OFF', 'LIVE'])
            ->and($codes('?status=active'))->toBe(['PCT', 'LIVE'])
            ->and($codes('?status=inactive'))->toBe(['OFF'])
            ->and($codes('?status=scheduled'))->toBe(['LATER'])
            ->and($codes('?status=expired'))->toBe(['OVER'])
            ->and($codes('?status=exhausted'))->toBe(['GONE'])
            ->and($codes('?type=percentage'))->toBe(['PCT'])
            ->and($codes('?q=winter'))->toBe(['PCT'])
            ->and($codes('?q=liv'))->toBe(['LIVE'])
            ->and($codes('?is_public=1'))->toBe(['LIVE']);
        $page = $this->getJson('/api/v1/admin/coupons?per_page=2&page=2')->assertOk();
        expect($page->json('meta.total'))->toBe(6)->and(collect($page->json('data'))->pluck('code')->all())->toBe(['OVER', 'LATER'])
            ->and(collect($this->getJson('/api/v1/admin/coupons')->json('data'))->pluck('status', 'code')->all())->toBe([
                'PCT' => 'active', 'GONE' => 'exhausted', 'OVER' => 'expired', 'LATER' => 'scheduled', 'OFF' => 'inactive', 'LIVE' => 'active',
            ]);
        $this->getJson('/api/v1/admin/coupons?status=bogus')->assertStatus(422);
    });

    it('shows one coupon, 404 for an unknown id', function () {
        $c = makeCoupon();
        actingAsStaff('admin');

        $this->getJson("/api/v1/admin/coupons/{$c->id}")->assertOk()->assertJsonPath('data.code', 'SAVE200')->assertJsonPath('data.value.amount', 20000);
        $this->getJson('/api/v1/admin/coupons/999999')->assertNotFound();
    });
});

describe('update, activate, deactivate, delete', function () {
    it('updates part of a coupon, clears fields of a changed type, replaces scopes and audits', function () {
        [$v] = stockedVariants([1]);
        $c = makeCoupon(['products' => [productOf($v)]]);
        actingAsStaff('admin');

        $this->patchJson("/api/v1/admin/coupons/{$c->id}", ['name_en' => 'Renamed'])->assertOk()
            ->assertJsonPath('data.name_en', 'Renamed')->assertJsonPath('data.value.amount', 20000)->assertJsonPath('data.product_ids', [productOf($v)]);

        $data = $this->patchJson("/api/v1/admin/coupons/{$c->id}", ['type' => 'percentage', 'value_bps' => 1500, 'max_discount_amount' => 30000, 'product_ids' => []])
            ->assertOk()->json('data');
        expect($data)->toMatchArray(['type' => 'percentage', 'value' => null, 'value_bps' => 1500, 'product_ids' => []]);

        $this->patchJson("/api/v1/admin/coupons/{$c->id}", ['type' => 'fixed'])->assertStatus(422)->assertJsonValidationErrors('value', 'errors');
        $this->patchJson("/api/v1/admin/coupons/{$c->id}", ['ends_at' => '2000-01-01T00:00:00Z', 'starts_at' => '2001-01-01T00:00:00Z'])->assertStatus(422);
        expect(DB::table('audit_logs')->where('action', 'coupon.updated')->count())->toBe(2);
    });

    it('refuses a usage limit below the uses made and a code change once used', function () {
        $c = makeCoupon(['used_count' => 3]);
        DB::table('coupon_redemptions')->insert(['coupon_id' => $c->id, 'order_id' => bareOrder()[0], 'phone' => '8801711000000', 'discount_amount' => '200.00', 'created_at' => now(), 'updated_at' => now()]);
        actingAsStaff('admin');

        $this->patchJson("/api/v1/admin/coupons/{$c->id}", ['usage_limit' => 2])->assertStatus(422)->assertJsonValidationErrors('usage_limit', 'errors');
        $this->patchJson("/api/v1/admin/coupons/{$c->id}", ['usage_limit' => 3])->assertOk();
        $this->patchJson("/api/v1/admin/coupons/{$c->id}", ['code' => 'NEWCODE'])->assertStatus(409)->assertJsonPath('code', 'COUPON_IN_USE');
        $this->patchJson("/api/v1/admin/coupons/{$c->id}", ['code' => 'save200'])->assertOk();   // the same code is not a change
    });

    it('activates and deactivates idempotently, auditing only real changes', function () {
        $c = makeCoupon();
        actingAsStaff('admin');

        $this->postJson("/api/v1/admin/coupons/{$c->id}/deactivate")->assertOk()->assertJsonPath('data.is_active', false)->assertJsonPath('data.status', 'inactive');
        $this->postJson("/api/v1/admin/coupons/{$c->id}/deactivate")->assertOk();
        $this->postJson("/api/v1/admin/coupons/{$c->id}/activate")->assertOk()->assertJsonPath('data.is_active', true);

        expect(DB::table('audit_logs')->where('action', 'coupon.deactivated')->count())->toBe(1)
            ->and(DB::table('audit_logs')->where('action', 'coupon.activated')->count())->toBe(1);
    });

    it('deletes a coupon never used (the code can be created again), refuses one that was used', function () {
        [$v] = stockedVariants([1]);
        $unused = makeCoupon(['code' => 'UNUSED', 'products' => [productOf($v)]]);
        $used = makeCoupon(['code' => 'USED']);
        DB::table('coupon_redemptions')->insert(['coupon_id' => $used->id, 'order_id' => bareOrder()[0], 'phone' => '8801711000000', 'discount_amount' => '200.00', 'released_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        actingAsStaff('admin');

        $this->deleteJson("/api/v1/admin/coupons/{$unused->id}")->assertOk();
        $this->deleteJson("/api/v1/admin/coupons/{$used->id}")->assertStatus(409)->assertJsonPath('code', 'COUPON_IN_USE');

        expect(Coupon::query()->pluck('code')->all())->toBe(['USED'])->and(DB::table('coupon_scopes')->count())->toBe(0)
            ->and(DB::table('audit_logs')->where('action', 'coupon.deleted')->count())->toBe(1);
        $this->postJson('/api/v1/admin/coupons', couponBody(['code' => 'UNUSED']))->assertCreated();
    });
});

describe('permissions', function () {
    it('needs coupons.view to read and coupons.manage to write', function () {
        $c = makeCoupon();

        $this->getJson('/api/v1/admin/coupons')->assertUnauthorized();

        actingAsStaff('order-manager');   // neither permission
        $this->getJson('/api/v1/admin/coupons')->assertForbidden();
        $this->getJson("/api/v1/admin/coupons/{$c->id}")->assertForbidden();
        $this->postJson('/api/v1/admin/coupons', couponBody())->assertForbidden();
        $this->patchJson("/api/v1/admin/coupons/{$c->id}", ['name_en' => 'x'])->assertForbidden();
        $this->postJson("/api/v1/admin/coupons/{$c->id}/deactivate")->assertForbidden();
        $this->deleteJson("/api/v1/admin/coupons/{$c->id}")->assertForbidden();
        expect(Coupon::query()->count())->toBe(1)->and(Coupon::first()->is_active)->toBeTrue();
    });

    it('lets a role with coupons.view read but not write', function () {
        $c = makeCoupon();
        $staff = actingAsStaff(null);
        $staff->givePermissionTo('coupons.view');

        $this->getJson('/api/v1/admin/coupons')->assertOk();
        $this->getJson("/api/v1/admin/coupons/{$c->id}")->assertOk();
        $this->postJson('/api/v1/admin/coupons', couponBody())->assertForbidden();
        $this->deleteJson("/api/v1/admin/coupons/{$c->id}")->assertForbidden();
    });

    it('does not accept a customer token', function () {
        actingAsCustomer();

        $this->getJson('/api/v1/admin/coupons')->assertUnauthorized();
    });
});
