<?php

require_once __DIR__.'/OrderHelpers.php';

use App\Modules\Identity\Models\Customer;
use App\Modules\Inventory\Contracts\StockLedger;
use Illuminate\Support\Facades\DB;

/*
| ORD-06: /admin/orders list, detail, confirm, process, cancel, notes.
*/

/** Three orders: A (Alice, newest), B (Bob, older, zone changed), C (guest, cancelled). Returns their public ids. Leaves no one signed in. */
function seedAdminOrders(): array
{
    [$a] = stockedVariants([50]);
    [, $aliceH] = customerWithToken('8801711000001');
    [, $bobH] = customerWithToken('8801711000002');

    $one = placedOrder($aliceH, [$a => 1], ['customer' => ['name' => 'Alice Rahman', 'phone' => '01711000001']]);
    $two = placedOrder($bobH, [$a => 2], ['customer' => ['name' => 'Bob Karim', 'phone' => '01711000002']]);
    $three = placedOrder(asGuest('g'), [$a => 1], ['customer' => ['name' => 'Guest Person', 'phone' => '01955667788']]);

    DB::table('orders')->where('public_id', $two['id'])->update(['placed_at' => now()->subDays(5), 'delivery_zone_code' => 'outside_dhaka']);
    cartCall('POST', '/orders/cancel', ['Idempotency-Key' => 'seed-c'], ['order_number' => $three['order_number'], 'phone' => '01955667788', 'reason' => 'Not needed'])->assertOk();

    return [$one['id'], $two['id'], $three['id']];
}

it('lists orders with every filter and a search', function () {
    [$one, $two, $three] = seedAdminOrders();
    actingAsStaff('order-manager');
    $ids = fn (string $qs) => array_column($this->getJson('/api/v1/admin/orders'.$qs)->assertOk()->json('data'), 'id');

    expect($ids(''))->toBe([$three, $one, $two]);
    expect($ids('?status=cancelled'))->toBe([$three])
        ->and($ids('?status=pending_confirmation'))->toBe([$one, $two])
        ->and($ids('?payment_method=cod'))->toHaveCount(3)
        ->and($ids('?payment_method=bkash'))->toBe([])
        ->and($ids('?payment_status=cancelled'))->toBe([$three])
        ->and($ids('?payment_status=pending'))->toBe([$one, $two])
        ->and($ids('?payment_status=paid'))->toBe([])
        ->and($ids('?zone=outside_dhaka'))->toBe([$two])
        ->and($ids('?date_from='.now()->subDay()->toDateString()))->toBe([$three, $one])
        ->and($ids('?date_to='.now()->subDays(2)->toDateString()))->toBe([$two])
        ->and($ids('?date_from='.now()->subDays(6)->toDateString().'&date_to='.now()->subDays(4)->toDateString()))->toBe([$two])
        ->and($ids('?q=Alice'))->toBe([$one])
        ->and($ids('?q=01955667788'))->toBe([$three])
        ->and($ids('?q=1955667'))->toBe([$three])
        ->and($ids('?q='.DB::table('orders')->where('public_id', $two)->value('order_number')))->toBe([$two])
        ->and($ids('?q=%25'))->toBe([])
        ->and($ids('?status=cancelled&payment_method=cod&q=Guest'))->toBe([$three]);

    $page = $this->getJson('/api/v1/admin/orders?per_page=2&page=2')->assertOk();
    expect($page->json('meta'))->toMatchArray(['total' => 3, 'per_page' => 2, 'current_page' => 2, 'last_page' => 2])
        ->and($page->json('data'))->toHaveCount(1);

    $row = $this->getJson('/api/v1/admin/orders?status=pending_confirmation&q=Bob')->json('data.0');
    expect($row)->toMatchArray(['id' => $two, 'status' => 'pending_confirmation', 'display_status' => 'Pending Confirmation', 'customer_name' => 'Bob Karim',
        'customer_phone' => '8801711000002', 'payment_method' => 'cod', 'payment_status' => 'pending', 'delivery_zone_code' => 'outside_dhaka', 'item_count' => 2]);

    $this->getJson('/api/v1/admin/orders?status=shipped')->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
});

it('shows an order with history, notes, payment and items', function () {
    [$one] = seedAdminOrders();
    $staff = actingAsStaff('order-manager');
    $this->postJson("/api/v1/admin/orders/{$one}/notes", ['body' => 'Customer asked for a morning delivery.'])->assertCreated();

    $d = $this->getJson("/api/v1/admin/orders/{$one}")->assertOk()->json('data');

    expect($d['id'])->toBe($one)
        ->and($d['customer'])->toMatchArray(['name' => 'Alice Rahman', 'phone' => '8801711000001'])
        ->and($d['items'])->toHaveCount(1)
        ->and($d['payment'])->toMatchArray(['method' => 'cod', 'status' => 'pending'])
        ->and($d['shipments'])->toBe([])
        ->and($d['history'])->toHaveCount(2)
        ->and($d['history'][0])->toMatchArray(['machine' => 'order', 'to_status' => 'pending_confirmation', 'actor_type' => 'customer'])
        ->and($d['notes'])->toHaveCount(1)
        ->and($d['notes'][0])->toMatchArray(['body' => 'Customer asked for a morning delivery.', 'staff_id' => $staff->id, 'staff_name' => 'Test Staff'])
        ->and($d['timeline'])->toHaveCount(1);

    $this->getJson('/api/v1/admin/orders/01ARZ3NDEKTSV4RRFFQ69G5FAV')->assertStatus(404)->assertJsonPath('code', 'NOT_FOUND');
});

it('confirms then processes, audited, and refuses illegal moves with INVALID_STATUS_TRANSITION', function () {
    [$one, , $cancelled] = seedAdminOrders();
    $staff = actingAsStaff('order-manager');

    $this->postJson("/api/v1/admin/orders/{$one}/process")->assertStatus(409)->assertJsonPath('code', 'INVALID_STATUS_TRANSITION')
        ->assertJsonPath('errors.from', 'pending_confirmation');
    $this->postJson("/api/v1/admin/orders/{$cancelled}/confirm")->assertStatus(409)->assertJsonPath('code', 'INVALID_STATUS_TRANSITION');

    $confirmed = $this->postJson("/api/v1/admin/orders/{$one}/confirm", ['note' => 'Phone verified'])->assertOk();
    expect($confirmed->json('data'))->toMatchArray(['status' => 'confirmed', 'display_status' => 'Confirmed'])
        ->and($confirmed->json('data.confirmed_at'))->not->toBeNull();

    $this->postJson("/api/v1/admin/orders/{$one}/confirm")->assertStatus(409)->assertJsonPath('code', 'INVALID_STATUS_TRANSITION');
    $this->postJson("/api/v1/admin/orders/{$one}/process")->assertOk()->assertJsonPath('data.status', 'processing')->assertJsonPath('data.display_status', 'Processing');

    expect(DB::table('order_status_history')->where('order_id', DB::table('orders')->where('public_id', $one)->value('id'))->where('machine', 'order')->orderBy('id')
        ->get(['from_status', 'to_status', 'actor_type', 'actor_id', 'note'])->map(fn ($r) => (array) $r)->all())->toBe([
            ['from_status' => null, 'to_status' => 'pending_confirmation', 'actor_type' => 'customer', 'actor_id' => DB::table('orders')->where('public_id', $one)->value('customer_id'), 'note' => 'Order placed'],
            ['from_status' => 'pending_confirmation', 'to_status' => 'confirmed', 'actor_type' => 'staff', 'actor_id' => $staff->id, 'note' => 'Phone verified'],
            ['from_status' => 'confirmed', 'to_status' => 'processing', 'actor_type' => 'staff', 'actor_id' => $staff->id, 'note' => null],
        ])
        ->and(DB::table('audit_logs')->where('action', 'order.status_changed')->where('actor_id', $staff->id)->count())->toBe(2);
});

it('does not let staff confirm an unpaid online order', function () {
    [$one] = seedAdminOrders();
    DB::table('orders')->where('public_id', $one)->update(['status' => 'pending_payment']);
    actingAsStaff('order-manager');

    $this->postJson("/api/v1/admin/orders/{$one}/confirm")->assertStatus(409)->assertJsonPath('code', 'INVALID_STATUS_TRANSITION');
    expect(DB::table('orders')->where('public_id', $one)->value('status'))->toBe('pending_payment');
});

it('cancels as staff with a reason: stock back once, payment cancelled, audited', function () {
    [$one, $two] = seedAdminOrders();
    $staff = actingAsStaff('order-manager');
    $before = app(StockLedger::class)->available([DB::table('product_variants')->value('id')])[DB::table('product_variants')->value('id')];

    $this->postJson("/api/v1/admin/orders/{$two}/cancel", [])->assertStatus(422);
    $res = $this->postJson("/api/v1/admin/orders/{$two}/cancel", ['reason' => 'Customer unreachable'])->assertOk();
    $again = $this->postJson("/api/v1/admin/orders/{$two}/cancel", ['reason' => 'Customer unreachable'])->assertOk();

    expect($res->json('data'))->toMatchArray(['status' => 'cancelled', 'cancel_reason' => 'Customer unreachable'])
        ->and($res->json('data.payment.status'))->toBe('cancelled')
        ->and($again->json('data.status'))->toBe('cancelled')
        ->and(app(StockLedger::class)->available([DB::table('product_variants')->value('id')])[DB::table('product_variants')->value('id')])->toBe($before + 2)
        ->and(DB::table('order_status_history')->where('actor_type', 'staff')->where('to_status', 'cancelled')->where('machine', 'order')->value('actor_id'))->toBe($staff->id)
        ->and(DB::table('audit_logs')->where('action', 'order.status_changed')->where('actor_id', $staff->id)->count())->toBe(1);
    assertStockConsistent();
});

it('adds internal notes: audited, validated, and never visible to the customer', function () {
    [$one] = seedAdminOrders();
    $staff = actingAsStaff('order-manager');

    $this->postJson("/api/v1/admin/orders/{$one}/notes", ['body' => ''])->assertStatus(422);
    $res = $this->postJson("/api/v1/admin/orders/{$one}/notes", ['body' => 'Fragile: pack carefully'])->assertCreated();

    expect($res->json('data.notes.0.body'))->toBe('Fragile: pack carefully')
        ->and(DB::table('order_notes')->count())->toBe(1)
        ->and(DB::table('audit_logs')->where('action', 'order.note_added')->where('actor_id', $staff->id)->count())->toBe(1);

    $customer = Customer::where('phone', '8801711000001')->first();
    app('auth')->forgetGuards();
    $this->json('GET', "/api/v1/orders/{$one}", [], ['Authorization' => 'Bearer '.$customer->createToken('t')->plainTextToken])
        ->assertOk()->assertDontSee('Fragile');
});

it('enforces the permissions of each action', function () {
    [$one] = seedAdminOrders();

    $this->getJson('/api/v1/admin/orders')->assertStatus(401);

    actingAsStaff(null);
    $this->getJson('/api/v1/admin/orders')->assertStatus(403)->assertJsonPath('code', 'FORBIDDEN');
    $this->getJson("/api/v1/admin/orders/{$one}")->assertStatus(403);

    actingAsStaff('customer-support');   // orders.view only
    $this->getJson('/api/v1/admin/orders')->assertOk();
    $this->postJson("/api/v1/admin/orders/{$one}/confirm")->assertStatus(403);
    $this->postJson("/api/v1/admin/orders/{$one}/notes", ['body' => 'x'])->assertStatus(403);
    $this->postJson("/api/v1/admin/orders/{$one}/cancel", ['reason' => 'because'])->assertStatus(403);

    actingAsStaff('accounts-manager');   // orders.view, no manage / cancel
    $this->getJson("/api/v1/admin/orders/{$one}")->assertOk();
    $this->postJson("/api/v1/admin/orders/{$one}/process")->assertStatus(403);
    $this->postJson("/api/v1/admin/orders/{$one}/cancel", ['reason' => 'because'])->assertStatus(403);

    actingAsStaff('inventory-manager');
    $this->getJson('/api/v1/admin/orders')->assertStatus(403);

    expect(DB::table('orders')->where('public_id', $one)->value('status'))->toBe('pending_confirmation');

    actingAsStaff('order-manager');
    $this->postJson("/api/v1/admin/orders/{$one}/confirm")->assertOk();
});

it('refuses a customer token on the admin endpoints', function () {
    [$one] = seedAdminOrders();
    [, $headers] = customerWithToken('8801711009999');

    cartCall('GET', '/admin/orders', $headers)->assertStatus(401);
    cartCall('POST', "/admin/orders/{$one}/confirm", $headers)->assertStatus(401);
});
