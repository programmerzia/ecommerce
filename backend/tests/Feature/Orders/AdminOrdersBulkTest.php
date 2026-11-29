<?php

require_once __DIR__.'/../Shipping/ShippingHelpers.php';

use App\Modules\Orders\Models\OrderAddress;
use Illuminate\Support\Facades\DB;

/* ORD-06 follow-up: bulk confirm / process / cancel, the extra list filters and sort. */

/** @return array{0: array, 1: array, 2: array} three COD orders of different customers, totals ৳(1000 + 60), 2 x ... */
function bulkOrders(): array
{
    [$v] = stockedVariants([50]);
    [, $h1] = customerWithToken('8801711000001');
    [, $h2] = customerWithToken('8801711000002');
    [, $h3] = customerWithToken('8801711000003');

    return [placedOrder($h1, [$v => 1]), placedOrder($h2, [$v => 2]), placedOrder($h3, [$v => 3])];
}

describe('bulk', function () {
    it('confirms and processes many orders, reporting the ones that cannot move', function () {
        [$a, $b, $c] = bulkOrders();
        asRole('order-manager');
        $this->postJson("/api/v1/admin/orders/{$c['id']}/cancel", ['reason' => 'Customer called'])->assertOk();

        $res = $this->postJson('/api/v1/admin/orders/bulk', ['ids' => [$a['id'], $b['id'], $c['id'], (string) str()->ulid()], 'action' => 'confirm', 'note' => 'Verified by phone'])->assertOk();

        expect($res->json('data'))->toMatchArray(['action' => 'confirm', 'total' => 4, 'succeeded' => 2, 'failed' => 2])
            ->and($res->json('data.results.0'))->toMatchArray(['id' => $a['id'], 'success' => true])
            ->and($res->json('data.results.2'))->toMatchArray(['id' => $c['id'], 'success' => false, 'code' => 'INVALID_STATUS_TRANSITION'])
            ->and($res->json('data.results.3'))->toMatchArray(['success' => false, 'code' => 'NOT_FOUND']);
        expect(DB::table('orders')->whereIn('public_id', [$a['id'], $b['id']])->pluck('status')->unique()->all())->toBe(['confirmed'])
            ->and(DB::table('order_status_history')->where('note', 'Verified by phone')->count())->toBe(2);

        $process = $this->postJson('/api/v1/admin/orders/bulk', ['ids' => [$a['id'], $b['id']], 'action' => 'process'])->assertOk();
        expect($process->json('data.succeeded'))->toBe(2)->and(DB::table('orders')->where('public_id', $a['id'])->value('status'))->toBe('processing');
    });

    it('cancels many orders through the cancellation path and gives the stock back', function () {
        [$a, $b] = bulkOrders();
        $variant = (int) DB::table('product_variants')->value('id');
        expect(stockOf($variant)['reserved'])->toBe(1 + 2 + 3);
        asRole('order-manager');

        $res = $this->postJson('/api/v1/admin/orders/bulk', ['ids' => [$a['id'], $b['id']], 'action' => 'cancel', 'reason' => 'Out of delivery area'])->assertOk();

        expect($res->json('data'))->toMatchArray(['succeeded' => 2, 'failed' => 0])
            ->and(stockOf($variant)['reserved'])->toBe(3)
            ->and(DB::table('orders')->where('public_id', $a['id'])->value('cancel_reason'))->toBe('Out of delivery area');
    });

    it('validates the request and checks the permission of the action', function () {
        [$a] = bulkOrders();
        asRole('order-manager');
        $post = fn (array $body) => $this->postJson('/api/v1/admin/orders/bulk', $body);

        $post(['ids' => [$a['id']], 'action' => 'cancel'])->assertStatus(422)->assertJsonValidationErrors('reason', 'errors');
        $post(['ids' => [$a['id']], 'action' => 'ship'])->assertStatus(422)->assertJsonValidationErrors('action', 'errors');
        $post(['ids' => [], 'action' => 'confirm'])->assertStatus(422);
        $post(['ids' => array_map(fn () => (string) str()->ulid(), range(1, 101)), 'action' => 'confirm'])->assertStatus(422)->assertJsonValidationErrors('ids', 'errors');
        $post(['ids' => [$a['id'], $a['id']], 'action' => 'confirm'])->assertStatus(422);

        asRole('customer-support');   // views orders only
        $post(['ids' => [$a['id']], 'action' => 'confirm'])->assertForbidden();
        $post(['ids' => [$a['id']], 'action' => 'cancel', 'reason' => 'abc'])->assertForbidden();
        asRole('accounts-manager');
        $post(['ids' => [$a['id']], 'action' => 'confirm'])->assertForbidden();
    });
});

describe('filters and sort', function () {
    it('filters by district, courier, shipment, coupon and total range', function () {
        [$a, $b, $c] = bulkOrders();
        $variant = (int) DB::table('product_variants')->value('id');
        asRole('order-manager');
        foreach ([$a, $b] as $o) {
            $this->postJson("/api/v1/admin/orders/{$o['id']}/confirm")->assertOk();
        }
        bookedShipment($a['id'], ['courier_name' => 'Steadfast']);
        DB::table('orders')->where('public_id', $c['id'])->update(['coupon_code' => 'EID10']);
        $district = (int) OrderAddress::query()->where('order_id', DB::table('orders')->where('public_id', $a['id'])->value('id'))->value('district_id');
        DB::table('order_addresses')->where('order_id', DB::table('orders')->where('public_id', $c['id'])->value('id'))->update(['district_id' => DB::table('districts')->where('id', '!=', $district)->value('id')]);
        asRole('order-manager');
        $ids = fn (string $qs) => array_column($this->getJson('/api/v1/admin/orders'.$qs)->assertOk()->json('data'), 'id');

        expect($ids("?district_id={$district}"))->toEqualCanonicalizing([$a['id'], $b['id']])
            ->and($ids('?courier=manual'))->toBe([$a['id']])
            ->and($ids('?courier=pathao'))->toBe([])
            ->and($ids('?has_shipment=1'))->toBe([$a['id']])
            ->and($ids('?has_shipment=0'))->toEqualCanonicalizing([$b['id'], $c['id']])
            ->and($ids('?coupon_code=eid10'))->toBe([$c['id']])
            ->and($ids('?coupon_code=NOPE'))->toBe([]);

        $total = fn (array $o) => $o['grand_total']['amount'];
        expect($ids('?min_total='.$total($b)))->toEqualCanonicalizing([$b['id'], $c['id']])
            ->and($ids('?max_total='.$total($b)))->toEqualCanonicalizing([$a['id'], $b['id']])
            ->and($ids('?min_total='.$total($b).'&max_total='.$total($b)))->toBe([$b['id']]);
        $this->getJson('/api/v1/admin/orders?min_total=500&max_total=100')->assertStatus(422)->assertJsonValidationErrors('max_total', 'errors');
    });

    it('sorts by a whitelisted column', function () {
        [$a, $b, $c] = bulkOrders();
        asRole('order-manager');
        $ids = fn (string $qs) => array_column($this->getJson('/api/v1/admin/orders'.$qs)->assertOk()->json('data'), 'id');

        expect($ids('?sort=grand_total'))->toBe([$a['id'], $b['id'], $c['id']])
            ->and($ids('?sort=-grand_total'))->toBe([$c['id'], $b['id'], $a['id']])
            ->and($ids('?sort=order_number'))->toBe(collect([$a, $b, $c])->sortBy('order_number')->pluck('id')->values()->all());
        $this->getJson('/api/v1/admin/orders?sort=customer_phone')->assertStatus(422)->assertJsonValidationErrors('sort', 'errors');
    });

    it('sorts the blocked phones', function () {
        asRole('order-manager');
        $this->postJson('/api/v1/admin/blocked-phones', ['phone' => '01711000009', 'reason' => 'Fake orders'])->assertCreated();
        $this->postJson('/api/v1/admin/blocked-phones', ['phone' => '01711000001', 'reason' => 'Refused parcel'])->assertCreated();

        $phones = fn (string $qs) => array_column($this->getJson('/api/v1/admin/blocked-phones'.$qs)->assertOk()->json('data'), 'phone');
        expect(count($phones('')))->toBe(2)->and($phones('?sort=phone')[0])->toContain('01711000001')->and($phones('?sort=-phone')[0])->toContain('01711000009');
        $this->getJson('/api/v1/admin/blocked-phones?sort=reason')->assertStatus(422);
    });
});
