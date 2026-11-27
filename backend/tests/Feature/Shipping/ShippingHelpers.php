<?php

require_once __DIR__.'/../Orders/OrderHelpers.php';

use App\Modules\Identity\Models\Staff;
use App\Modules\Shipping\Database\Seeders\CouriersSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;

/** Signs in as the (one per role) staff member with that role; null = a staff member with no role. */
function asRole(?string $role): Staff
{
    app('auth')->forgetGuards();
    $staff = Staff::query()->where('email', ($role ?? 'no-role').'@example.test')->first() ?? actingAsStaff($role);
    test()->actingAs($staff, 'staff');

    return $staff;
}

function adminJson(string $method, string $uri, array $data = [], array $headers = [], ?string $role = 'delivery-manager'): TestResponse
{
    asRole($role);

    return test()->json($method, '/api/v1/admin'.$uri, $data, $headers);
}

/**
 * A COD order placed by a signed-in customer (through checkout) and confirmed by an order manager.
 *
 * @param  array<int, int>  $lines  variant id => quantity
 * @return array{0: array<string, mixed>, 1: array<string, string>} [the placed order, the customer's headers]
 */
function confirmedOrder(array $lines, string $phone = '8801711223344'): array
{
    [, $headers] = customerWithToken($phone);
    $order = placedOrder($headers, $lines);
    adminJson('POST', "/orders/{$order['id']}/confirm", [], [], 'order-manager')->assertOk();

    return [$order, $headers];
}

/** Records a manual shipment for the order (POST /admin/orders/{id}/shipments). */
function bookShipment(string $orderId, array $body = [], ?string $key = null, ?string $role = 'delivery-manager'): TestResponse
{
    test()->seed(CouriersSeeder::class);

    return adminJson('POST', "/orders/{$orderId}/shipments", $body + [
        'courier_name' => 'Steadfast',
        'consignment_id' => 'SF-'.strtoupper(Str::random(8)),
        'tracking_url' => 'https://steadfast.com.bd/t/SF123',
    ], ['Idempotency-Key' => $key ?? (string) Str::uuid()], $role);
}

/** Books a shipment and returns its id. */
function bookedShipment(string $orderId, array $body = []): string
{
    return bookShipment($orderId, $body)->assertCreated()->json('data.id');
}

/** POST /admin/shipments/{id}/{action}, e.g. `picked-up`. */
function moveShipment(string $shipmentId, string $action, ?string $note = null, ?string $role = 'delivery-manager'): TestResponse
{
    return adminJson('POST', "/shipments/{$shipmentId}/{$action}", $note === null ? [] : ['note' => $note], [], $role);
}

function customerOrder(array $headers, string $orderId): array
{
    return cartCall('GET', "/orders/{$orderId}", $headers)->assertOk()->json('data');
}

function adminOrder(string $orderId): array
{
    return adminJson('GET', "/orders/{$orderId}", [], [], 'order-manager')->assertOk()->json('data');
}

/** on_hand and reserved of a variant's counter row. */
function stockOf(int $variantId): array
{
    $row = DB::table('inventories')->where('variant_id', $variantId)->first(['on_hand', 'reserved']);

    return ['on_hand' => (int) $row->on_hand, 'reserved' => (int) $row->reserved];
}
