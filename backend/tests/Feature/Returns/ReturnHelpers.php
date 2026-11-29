<?php

require_once __DIR__.'/../Shipping/ShippingHelpers.php';

use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;

/**
 * A COD order placed by a signed-in customer, confirmed, shipped and delivered (so its COD payment is paid).
 *
 * @param  array<int, int>  $lines  variant id => quantity
 * @return array{0: array<string, mixed>, 1: array<string, string>} [the customer's view of the order, the customer's headers]
 */
function deliveredOrder(array $lines, string $phone = '8801711223344'): array
{
    [$order, $headers] = confirmedOrder($lines, $phone);
    $shipment = bookedShipment($order['id']);
    moveShipment($shipment, 'picked-up')->assertOk();
    moveShipment($shipment, 'delivered')->assertOk();

    return [customerOrder($headers, $order['id']), $headers];
}

/** @param  list<array{0: int, 1: int, 2?: string}>  $items  [order item id, quantity, reason] */
function returnBody(array $items, array $overrides = []): array
{
    return array_replace([
        'items' => array_map(fn ($i) => ['order_item_id' => $i[0], 'quantity' => $i[1], 'reason_code' => $i[2] ?? 'damaged', 'note' => 'Box was crushed'], $items),
        'refund_method' => 'bkash',
        'refund_account_number' => '01711223344',
    ], $overrides);
}

function requestReturn(array $headers, string $orderId, array $body, ?string $key = null): TestResponse
{
    return cartCall('POST', "/orders/{$orderId}/returns", $headers + ['Idempotency-Key' => $key ?? (string) Str::uuid()], $body);
}

/** POST /admin/returns/{id}/{action} as a role (order-manager by default). Receive and refund get an Idempotency-Key. */
function returnAction(string $returnId, string $action, array $body = [], ?string $role = 'order-manager', ?string $key = null): TestResponse
{
    return adminJson('POST', "/returns/{$returnId}/{$action}", $body, ['Idempotency-Key' => $key ?? (string) Str::uuid()], $role);
}

/** Requests, approves and receives a return of the given lines (all resellable unless `$damaged`). Returns the admin view. */
function receivedReturn(array $headers, array $order, array $items, bool $damaged = false): array
{
    $return = requestReturn($headers, $order['id'], returnBody($items))->assertCreated()->json('data');
    returnAction($return['id'], 'approve')->assertOk();

    return returnAction($return['id'], 'receive', ['items' => array_map(fn ($ri) => [
        'id' => $ri['id'], 'resellable_quantity' => $damaged ? 0 : $ri['quantity'], 'damaged_quantity' => $damaged ? $ri['quantity'] : 0,
    ], $return['items'])])->assertOk()->json('data');
}
