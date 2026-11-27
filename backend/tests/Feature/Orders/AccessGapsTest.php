<?php

require_once __DIR__.'/OrderHelpers.php';

use App\Modules\Identity\Database\Seeders\RolesAndPermissionsSeeder;
use App\Modules\Identity\Models\Staff;
use Illuminate\Support\Facades\DB;

/*
| Order access gaps: a staff token on customer routes, a customer token on admin routes, and no staff data in
| any customer response (ORD-04, ORD-06).
*/

/** A real staff bearer token (not actingAs), so the request goes through the guard that actually decides. */
function gapStaffToken(string $role = 'super-admin'): string
{
    test()->seed(RolesAndPermissionsSeeder::class);
    $staff = Staff::create(['name' => 'Token Staff', 'email' => $role.'-token@example.test', 'password' => 'secret-password']);
    $staff->assignRole($role);

    return $staff->createToken('test')->plainTextToken;
}

/** Every key at any depth of a decoded JSON value. */
function gapJsonKeys(mixed $value): array
{
    if (! is_array($value)) {
        return [];
    }
    $keys = [];
    foreach ($value as $key => $child) {
        if (is_string($key)) {
            $keys[] = $key;
        }
        $keys = [...$keys, ...gapJsonKeys($child)];
    }

    return $keys;
}

it('refuses a staff bearer token on every customer order route', function () {
    [$a] = stockedVariants([10]);
    [, $customerH] = customerWithToken();
    $order = placedOrder($customerH, [$a => 1]);
    $staffH = ['Authorization' => 'Bearer '.gapStaffToken()];

    cartCall('GET', '/orders', $staffH)->assertStatus(401);
    cartCall('GET', "/orders/{$order['id']}", $staffH)->assertStatus(401);
    cartCall('POST', "/orders/{$order['id']}/cancel", $staffH + ['Idempotency-Key' => 'staff-try'], ['reason' => 'Staff trying'])->assertStatus(401);

    expect(DB::table('orders')->value('status'))->toBe('pending_confirmation')->and(availableOf($a))->toBe(9);
});

it('refuses a customer bearer token on every admin order route, changing nothing', function () {
    [$a] = stockedVariants([10]);
    [, $customerH] = customerWithToken('8801711000009');
    $order = placedOrder($customerH, [$a => 1]);

    cartCall('GET', '/admin/orders', $customerH)->assertStatus(401);
    cartCall('GET', "/admin/orders/{$order['id']}", $customerH)->assertStatus(401);
    cartCall('POST', "/admin/orders/{$order['id']}/confirm", $customerH)->assertStatus(401);
    cartCall('POST', "/admin/orders/{$order['id']}/process", $customerH)->assertStatus(401);
    cartCall('POST', "/admin/orders/{$order['id']}/cancel", $customerH, ['reason' => 'Customer trying'])->assertStatus(401);
    cartCall('POST', "/admin/orders/{$order['id']}/notes", $customerH, ['body' => 'Sneaky note'])->assertStatus(401);

    expect(DB::table('orders')->value('status'))->toBe('pending_confirmation')
        ->and(DB::table('order_notes')->count())->toBe(0)
        ->and(availableOf($a))->toBe(9);
});

it('keeps staff data out of every customer response, even after an internal note and a confirmation', function () {
    [$a] = stockedVariants([10]);
    [, $headers] = customerWithToken();
    $order = placedOrder($headers, [$a => 1]);
    DB::table('order_items')->update(['purchase_cost' => '640.00']);

    actingAsStaff('order-manager');
    $this->postJson("/api/v1/admin/orders/{$order['id']}/notes", ['body' => 'Internal: VIP, watch for returns'])->assertCreated();
    $this->postJson("/api/v1/admin/orders/{$order['id']}/confirm")->assertOk();

    $detail = cartCall('GET', "/orders/{$order['id']}", $headers)->assertOk();
    $track = cartCall('POST', '/orders/track', [], ['order_number' => $order['order_number'], 'phone' => '01822334455'])->assertOk();
    $list = cartCall('GET', '/orders', $headers)->assertOk();

    $forbidden = ['purchase_cost', 'staff_id', 'staff_name', 'actor_type', 'actor_id', 'actor_name', 'notes', 'note_id',
        'history', 'customer_id', 'internal', 'audit', 'created_by', 'confirmed_by'];

    foreach ([$detail, $track, $list] as $response) {
        expect(array_intersect(gapJsonKeys($response->json()), $forbidden))->toBe([])
            ->and($response->getContent())->not->toContain('purchase_cost')
            ->and($response->getContent())->not->toContain('Internal: VIP');
    }

    // The customer still sees the real status, now confirmed.
    expect($detail->json('data.status'))->toBe('confirmed')
        ->and($detail->json('data.display_status'))->toBe('Confirmed');
});
