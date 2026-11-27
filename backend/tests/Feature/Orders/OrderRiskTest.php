<?php

require_once __DIR__.'/../Shipping/ShippingHelpers.php';

use App\Modules\Orders\Actions\RecordOrderRisk;
use App\Modules\Orders\Models\BlockedPhone;
use App\Platform\Settings\Settings;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Variants priced ৳1,000 each; the COD review threshold is lowered to ৳2,500 so two lines stay under it and three go over. */
function riskSetup(int $threshold = 250000): int
{
    [$variant] = stockedVariants([100], 'rsk'.random_int(1000, 9999));
    Settings::set('cod_review_threshold', $threshold);

    return $variant;
}

function riskOf(string $orderPublicId): ?object
{
    return DB::table('order_risk_checks')->where('order_id', DB::table('orders')->where('public_id', $orderPublicId)->value('id'))->first();
}

describe('the risk decision on a COD order', function () {
    it('records a clear decision for a COD order below the review threshold', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000101');

        $order = placedOrder($headers, [$variant => 1]);

        $risk = riskOf($order['id']);
        expect($risk->decision)->toBe('clear')->and(json_decode($risk->reasons))->toBe([])->and($risk->reviewed_at)->toBeNull();
        $detail = adminJson('GET', "/orders/{$order['id']}", [], [], 'order-manager')->assertOk();
        $detail->assertJsonPath('data.needs_review', false)->assertJsonPath('data.risk.decision', 'clear')->assertJsonPath('data.risk.reasons', []);
        adminJson('GET', '/orders', [], [], 'order-manager')->assertJsonPath('data.0.needs_review', false)->assertJsonPath('data.0.risk_reasons', []);
        expect(DB::table('audit_logs')->where('action', 'order.risk_flagged')->count())->toBe(0);
    });

    it('flags a COD order above the threshold for review in the list and the detail, with the numbers', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000102');

        $order = placedOrder($headers, [$variant => 3]);

        $risk = riskOf($order['id']);
        expect($risk->decision)->toBe('review')->and(json_decode($risk->reasons))->toBe(['cod_value_over_threshold'])
            ->and($risk->review_threshold)->toBe('2500.00');
        $row = adminJson('GET', '/orders', [], [], 'order-manager')->assertOk()->json('data.0');
        expect($row)->toMatchArray(['id' => $order['id'], 'needs_review' => true, 'risk_reasons' => ['cod_value_over_threshold']]);

        $detail = adminJson('GET', "/orders/{$order['id']}", [], [], 'order-manager')->assertOk()->json('data');
        expect($detail['needs_review'])->toBeTrue()
            ->and($detail['risk'])->toMatchArray(['decision' => 'review', 'reasons' => ['cod_value_over_threshold'], 'reviewed_at' => null, 'review_note' => null])
            ->and($detail['risk']['review_threshold'])->toBe(['amount' => 250000, 'currency' => 'BDT'])
            ->and($detail['risk']['order_total']['amount'])->toBeGreaterThan(250000);
        expect(DB::table('audit_logs')->where('action', 'order.risk_flagged')->count())->toBe(1);
    });

    it('does not flag a total exactly at the threshold', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000103');
        $total = placedOrder($headers, [$variant => 1])['grand_total']['amount'];   // ৳1,000 + delivery
        Settings::set('cod_review_threshold', $total);

        $order = placedOrder($headers, [$variant => 1]);

        expect(riskOf($order['id'])->decision)->toBe('clear');
        Settings::set('cod_review_threshold', $total - 1);
        expect(riskOf(placedOrder($headers, [$variant => 1])['id'])->decision)->toBe('review');
    });

    it('uses the documented default threshold of ৳10,000', function () {
        expect(Settings::get('cod_review_threshold')->poisha)->toBe(1000000);
    });

    it('flags a phone blocklisted after the order was placed, and is idempotent', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000104');
        $order = placedOrder($headers, [$variant => 1]);
        $orderId = DB::table('orders')->where('public_id', $order['id'])->value('id');

        DB::table('order_risk_checks')->where('order_id', $orderId)->delete();
        BlockedPhone::create(['phone' => '8801822334455', 'reason' => 'Refused three parcels']);
        app(RecordOrderRisk::class)->handle($orderId);
        app(RecordOrderRisk::class)->handle($orderId);

        $risk = DB::table('order_risk_checks')->where('order_id', $orderId)->get();
        expect($risk)->toHaveCount(1)->and($risk[0]->decision)->toBe('review')->and(json_decode($risk[0]->reasons))->toBe(['phone_blocklisted']);
        expect(DB::table('audit_logs')->where('action', 'order.risk_flagged')->count())->toBe(1);
    });

    it('lists both reasons when both apply', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000105');
        $orderId = DB::table('orders')->where('public_id', placedOrder($headers, [$variant => 3])['id'])->value('id');
        DB::table('order_risk_checks')->where('order_id', $orderId)->delete();
        BlockedPhone::create(['phone' => '8801822334455']);

        app(RecordOrderRisk::class)->handle($orderId);

        expect(json_decode(DB::table('order_risk_checks')->where('order_id', $orderId)->value('reasons')))->toBe(['phone_blocklisted', 'cod_value_over_threshold']);
    });

    it('does not check an order that is not cash on delivery', function () {
        [$id] = bareOrder('pending_payment');
        DB::table('orders')->where('id', $id)->update(['payment_method' => 'bkash']);

        expect(app(RecordOrderRisk::class)->handle($id))->toBeNull()
            ->and(DB::table('order_risk_checks')->count())->toBe(0);
    });

    it('never shows the risk decision to the customer', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000106');
        $order = placedOrder($headers, [$variant => 3]);

        $json = json_encode(cartCall('GET', "/orders/{$order['id']}", $headers)->assertOk()->json());
        expect($json)->not->toContain('needs_review')->not->toContain('risk')->not->toContain('cod_value_over_threshold');
        expect(json_encode($order))->not->toContain('risk');
    });

    it('filters the admin list to orders needing review, and drops cancelled ones', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000107');
        $flagged = placedOrder($headers, [$variant => 3]);
        $other = placedOrder($headers, [$variant => 1]);
        $cancelled = placedOrder($headers, [$variant => 3]);
        cancelAsOwner($headers, $cancelled['id'])->assertOk();

        $list = adminJson('GET', '/orders?needs_review=1', [], [], 'order-manager')->assertOk();
        expect(array_column($list->json('data'), 'id'))->toBe([$flagged['id']]);
        adminJson('GET', '/orders?needs_review=0', [], [], 'order-manager')->assertOk()->assertJsonCount(3, 'data');
        adminJson('GET', "/orders/{$cancelled['id']}", [], [], 'order-manager')->assertJsonPath('data.needs_review', false)->assertJsonPath('data.risk.decision', 'review');
        expect($other['id'])->not->toBeEmpty();
    });

    it('counts orders needing review on the dashboard', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000108');
        placedOrder($headers, [$variant => 3]);
        placedOrder($headers, [$variant => 3]);
        placedOrder($headers, [$variant => 1]);
        Cache::flush();

        asRole('admin');
        $this->getJson('/api/v1/admin/dashboard')->assertOk()->assertJsonPath('data.orders.needs_review', 2);
    });
});

describe('clearing a review', function () {
    it('clears with a note, audits it, and the order stops needing review', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000110');
        $order = placedOrder($headers, [$variant => 3]);

        $response = adminJson('POST', "/orders/{$order['id']}/risk/clear", ['note' => 'Customer confirmed by phone'], [], 'order-manager')->assertOk();

        expect($response->json('data.needs_review'))->toBeFalse()
            ->and($response->json('data.risk'))->toMatchArray(['decision' => 'review', 'review_note' => 'Customer confirmed by phone'])
            ->and($response->json('data.risk.reviewed_at'))->not->toBeNull()
            ->and($response->json('data.risk.reviewed_by_name'))->toBe('Test Staff')
            ->and($response->json('data.status'))->toBe('pending_confirmation');
        expect(DB::table('audit_logs')->where('action', 'order.risk_cleared')->count())->toBe(1);
        adminJson('GET', '/orders?needs_review=1', [], [], 'order-manager')->assertJsonCount(0, 'data');
    });

    it('is refused a second time and for an order that was never flagged', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000111');
        $flagged = placedOrder($headers, [$variant => 3]);
        $fine = placedOrder($headers, [$variant => 1]);

        adminJson('POST', "/orders/{$flagged['id']}/risk/clear", [], [], 'order-manager')->assertOk();
        adminJson('POST', "/orders/{$flagged['id']}/risk/clear", [], [], 'order-manager')->assertStatus(409)->assertJsonPath('code', 'RISK_REVIEW_NOT_PENDING');
        adminJson('POST', "/orders/{$fine['id']}/risk/clear", [], [], 'order-manager')->assertStatus(409)->assertJsonPath('code', 'RISK_REVIEW_NOT_PENDING');
        adminJson('POST', '/orders/01JZZZZZZZZZZZZZZZZZZZZZZZ/risk/clear', [], [], 'order-manager')->assertNotFound();
        expect(DB::table('audit_logs')->where('action', 'order.risk_cleared')->count())->toBe(1);
    });

    it('is also done by confirming the order', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000112');
        $order = placedOrder($headers, [$variant => 3]);

        adminJson('POST', "/orders/{$order['id']}/confirm", [], [], 'order-manager')->assertOk()
            ->assertJsonPath('data.status', 'confirmed')->assertJsonPath('data.needs_review', false);

        $risk = riskOf($order['id']);
        expect($risk->reviewed_at)->not->toBeNull()->and($risk->review_note)->toBe('Cleared by confirming the order');
    });

    it('confirming an order that was not flagged works as before', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000113');
        $order = placedOrder($headers, [$variant => 1]);

        adminJson('POST', "/orders/{$order['id']}/confirm", [], [], 'order-manager')->assertOk()->assertJsonPath('data.status', 'confirmed');
        expect(DB::table('audit_logs')->where('action', 'order.risk_cleared')->count())->toBe(0);
    });

    it('needs orders.manage', function () {
        $variant = riskSetup();
        [, $headers] = customerWithToken('8801711000114');
        $order = placedOrder($headers, [$variant => 3]);

        foreach (['customer-support', 'accounts-manager', 'product-manager'] as $role) {
            adminJson('POST', "/orders/{$order['id']}/risk/clear", [], [], $role)->assertForbidden();
        }
        expect(riskOf($order['id'])->reviewed_at)->toBeNull();
    });
});

describe('place-order and the blocklist', function () {
    it('refuses a blocklisted customer phone for COD with PHONE_BLOCKED and places nothing', function () {
        $variant = riskSetup();
        BlockedPhone::create(['phone' => '8801822334455']);
        $headers = asGuest('blocked');

        addLine($headers, $variant, 2);
        $id = upazila();
        $total = quote($headers, $id)->assertOk()->json('data.grand_total.amount');

        placeOrder($headers, orderBody($id, $total))->assertStatus(403)->assertJsonPath('code', 'PHONE_BLOCKED');

        expect(DB::table('orders')->count())->toBe(0)
            ->and(stockOf($variant))->toBe(['on_hand' => 100, 'reserved' => 0]);
        cartCall('GET', '/cart', $headers)->assertOk()->assertJsonCount(1, 'data.items');   // the cart is untouched
    });

    it('also refuses a blocklisted delivery contact phone, in any spelling', function () {
        $variant = riskSetup();
        BlockedPhone::create(['phone' => '8801933445566']);
        $headers = asGuest('blocked2');
        addLine($headers, $variant);
        $id = upazila();
        $total = quote($headers, $id)->json('data.grand_total.amount');

        placeOrder($headers, orderBody($id, $total, ['address' => ['phone' => '+880 1933-445566']]))->assertStatus(403)->assertJsonPath('code', 'PHONE_BLOCKED');
        placeOrder($headers, orderBody($id, $total, ['address' => ['phone' => '01933445566']]))->assertStatus(403)->assertJsonPath('code', 'PHONE_BLOCKED');
    });

    it('refuses a signed-in customer on the blocklist too', function () {
        $variant = riskSetup();
        BlockedPhone::create(['phone' => '8801711000120']);
        [, $headers] = customerWithToken('8801711000120');
        addLine($headers, $variant);
        $id = upazila();
        $total = quote($headers, $id)->json('data.grand_total.amount');

        // the signed-in customer orders with their own number
        placeOrder($headers, orderBody($id, $total, ['customer' => ['phone' => '01711000120']]))->assertStatus(403)->assertJsonPath('code', 'PHONE_BLOCKED');
    });

    it('accepts the order once the phone is removed from the blocklist, and other phones are never affected', function () {
        $variant = riskSetup();
        $blocked = BlockedPhone::create(['phone' => '8801822334455']);
        $headers = asGuest('unblocked');
        addLine($headers, $variant);
        $id = upazila();
        $total = quote($headers, $id)->json('data.grand_total.amount');

        placeOrder($headers, orderBody($id, $total, ['customer' => ['phone' => '01711000999']]))->assertCreated();

        addLine($headers, $variant);
        $total = quote($headers, $id)->json('data.grand_total.amount');
        placeOrder($headers, orderBody($id, $total))->assertStatus(403);

        $blocked->delete();
        placeOrder($headers, orderBody($id, $total))->assertCreated();
    });

    it('replays the refusal for the same Idempotency-Key, and a new key succeeds once the phone is unblocked', function () {
        $variant = riskSetup();
        $blocked = BlockedPhone::create(['phone' => '8801822334455']);
        $headers = asGuest('idem');
        addLine($headers, $variant);
        $id = upazila();
        $total = quote($headers, $id)->json('data.grand_total.amount');

        placeOrder($headers, orderBody($id, $total), 'key-1')->assertStatus(403);
        $blocked->delete();
        placeOrder($headers, orderBody($id, $total), 'key-1')->assertStatus(403);   // same key, same answer
        placeOrder($headers, orderBody($id, $total), 'key-2')->assertCreated();
        expect(DB::table('orders')->count())->toBe(1);
    });
});

describe('blocklist admin', function () {
    it('adds a phone in any Bangladeshi spelling, stores it canonically, and audits it', function () {
        adminJson('POST', '/blocked-phones', ['phone' => '01711-223344', 'reason' => 'Refused 3 parcels'], [], 'order-manager')->assertCreated()
            ->assertJsonPath('data.phone', '01711223344')->assertJsonPath('data.reason', 'Refused 3 parcels');

        expect(BlockedPhone::sole()->phone)->toBe('8801711223344')->and(BlockedPhone::sole()->created_by)->not->toBeNull()
            ->and(DB::table('audit_logs')->where('action', 'blocked_phone.created')->count())->toBe(1);
    });

    it('refuses an invalid phone and a duplicate', function () {
        adminJson('POST', '/blocked-phones', ['phone' => '12345'], [], 'order-manager')->assertStatus(422)->assertJsonValidationErrors(['phone']);
        adminJson('POST', '/blocked-phones', [], [], 'order-manager')->assertStatus(422)->assertJsonValidationErrors(['phone']);
        adminJson('POST', '/blocked-phones', ['phone' => '01711223344'], [], 'order-manager')->assertCreated();
        adminJson('POST', '/blocked-phones', ['phone' => '+8801711223344'], [], 'order-manager')->assertStatus(422)->assertJsonValidationErrors(['phone']);
    });

    it('lists newest first, searches by phone digits and reason', function () {
        BlockedPhone::create(['phone' => '8801711000001', 'reason' => 'Fake orders']);
        BlockedPhone::create(['phone' => '8801822000002', 'reason' => 'Refused parcels']);

        $all = adminJson('GET', '/blocked-phones', [], [], 'order-manager')->assertOk();
        expect(array_column($all->json('data'), 'phone'))->toBe(['01822000002', '01711000001'])
            ->and($all->json('meta.total'))->toBe(2);
        adminJson('GET', '/blocked-phones?q=11000001', [], [], 'order-manager')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.phone', '01711000001');
        adminJson('GET', '/blocked-phones?q=refused', [], [], 'order-manager')->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.phone', '01822000002');
    });

    it('updates the reason only, and removes a phone with an audit row', function () {
        $blocked = BlockedPhone::create(['phone' => '8801711000003', 'reason' => 'old']);

        adminJson('PATCH', "/blocked-phones/{$blocked->id}", ['reason' => 'new', 'phone' => '01999999999'], [], 'order-manager')->assertOk()
            ->assertJsonPath('data.reason', 'new')->assertJsonPath('data.phone', '01711000003');
        adminJson('PATCH', "/blocked-phones/{$blocked->id}", ['reason' => null], [], 'order-manager')->assertOk()->assertJsonPath('data.reason', null);
        adminJson('DELETE', "/blocked-phones/{$blocked->id}", [], [], 'order-manager')->assertOk();

        expect(BlockedPhone::count())->toBe(0)
            ->and(DB::table('audit_logs')->whereIn('action', ['blocked_phone.updated', 'blocked_phone.deleted'])->count())->toBe(3);
        adminJson('DELETE', "/blocked-phones/{$blocked->id}", [], [], 'order-manager')->assertNotFound();
    });

    it('lets staff with orders.view read the list but only orders.manage change it', function () {
        $blocked = BlockedPhone::create(['phone' => '8801711000004']);

        adminJson('GET', '/blocked-phones', [], [], 'customer-support')->assertOk();
        adminJson('POST', '/blocked-phones', ['phone' => '01711000005'], [], 'customer-support')->assertForbidden();
        adminJson('PATCH', "/blocked-phones/{$blocked->id}", ['reason' => 'x'], [], 'customer-support')->assertForbidden();
        adminJson('DELETE', "/blocked-phones/{$blocked->id}", [], [], 'customer-support')->assertForbidden();
        foreach (['product-manager', null] as $role) {
            adminJson('GET', '/blocked-phones', [], [], $role)->assertForbidden();
        }
        expect(BlockedPhone::count())->toBe(1);
    });

    it('needs a staff token', function () {
        $this->getJson('/api/v1/admin/blocked-phones')->assertUnauthorized();
    });
});
