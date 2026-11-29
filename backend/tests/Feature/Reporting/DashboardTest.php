<?php

require_once __DIR__.'/../Shipping/ShippingHelpers.php';

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

function dashboard(?string $role = 'admin')
{
    asRole($role);

    return test()->getJson('/api/v1/admin/dashboard');
}

/** Money object -> poisha. */
function poisha(array $money): int
{
    return $money['amount'];
}

it('answers zeros and empty lists on an empty shop', function () {
    $data = dashboard()->assertOk()->json('data');

    expect($data['sales']['total'])->toBe(['amount' => ['amount' => 0, 'currency' => 'BDT'], 'orders' => 0])
        ->and($data['orders'])->toMatchArray(['total' => 0, 'pending' => 0, 'delivered' => 0, 'cancelled' => 0, 'needs_review' => 0])
        ->and($data['customers'])->toBe(['total' => 0, 'new_this_month' => 0])
        ->and($data['products'])->toBe(['total' => 0, 'active' => 0])
        ->and($data['inventory'])->toBe(['low_stock_variants' => 0, 'out_of_stock_variants' => 0])
        ->and($data['payments'])->toBe(['by_method' => [], 'by_status' => []])
        ->and($data['cod']['collected'])->toBe(['amount' => 0, 'currency' => 'BDT'])
        ->and($data['delivery'])->toMatchArray(['delivered' => 0, 'returned' => 0, 'in_flight' => 0, 'success_bp' => null, 'average_hours' => null]);
});

it('reports sales, orders, customers, products, payments, COD and delivery from real activity', function () {
    [$variant, $other] = stockedVariants([20, 3], 'dash');

    // one order delivered (COD collected), one cancelled, one still waiting for confirmation, one confirmed and shipped
    [$delivered] = confirmedOrder([$variant => 1], '8801711000001');
    $shipment = bookedShipment($delivered['id']);
    moveShipment($shipment, 'picked-up')->assertOk();
    moveShipment($shipment, 'delivered')->assertOk();

    [$toCancel, $cancelHeaders] = confirmedOrder([$variant => 2], '8801711000002');
    cancelAsOwner($cancelHeaders, $toCancel['id'])->assertOk();

    [, $waitHeaders] = customerWithToken('8801711000003');
    $waiting = placedOrder($waitHeaders, [$variant => 1]);

    [$shipped] = confirmedOrder([$variant => 1], '8801711000004');
    $second = bookedShipment($shipped['id']);
    moveShipment($second, 'picked-up')->assertOk();

    DB::table('inventories')->where('variant_id', $other)->update(['low_stock_threshold' => 5]);   // 3 available <= 5
    Cache::flush();

    $data = dashboard()->assertOk()->json('data');

    $liveTotal = (int) round(DB::table('orders')->where('status', '!=', 'cancelled')->sum('grand_total') * 100);
    $codPaid = (int) round(DB::table('payments')->where('method', 'cod')->where('status', 'paid')->sum('amount') * 100);
    $codPending = (int) round(DB::table('payments')->where('method', 'cod')->where('status', 'pending')->sum('amount') * 100);

    expect(poisha($data['sales']['total']['amount']))->toBe($liveTotal)->and($liveTotal)->toBeGreaterThan(0)
        ->and($data['sales']['total']['orders'])->toBe(3)
        ->and($data['sales']['today']['orders'])->toBe(3)
        ->and($data['sales']['month']['orders'])->toBe(3)
        ->and($data['orders'])->toMatchArray([
            'total' => 4, 'pending' => 1, 'pending_confirmation' => 1, 'confirmed' => 0, 'processing' => 1, 'completed' => 1,
            'delivered' => 1, 'cancelled' => 1, 'needs_review' => 0,
        ])
        ->and($data['customers']['total'])->toBe(4)
        ->and($data['products'])->toBe(['total' => 1, 'active' => 1])
        ->and($data['inventory'])->toBe(['low_stock_variants' => 1, 'out_of_stock_variants' => 0])
        ->and($data['payments']['by_method'])->toHaveCount(1)
        ->and($data['payments']['by_method'][0])->toMatchArray(['method' => 'cod', 'count' => 4])
        ->and(poisha($data['payments']['by_method'][0]['paid']))->toBe($codPaid)->and($codPaid)->toBeGreaterThan(0)
        ->and(collect($data['payments']['by_status'])->pluck('count', 'status')->all())->toBe(['cancelled' => 1, 'paid' => 1, 'pending' => 2])
        ->and(poisha($data['cod']['collected']))->toBe($codPaid)
        ->and(poisha($data['cod']['outstanding']))->toBe($codPending)
        ->and($data['delivery'])->toMatchArray(['delivered' => 1, 'returned' => 0, 'in_flight' => 1, 'success_bp' => 10000, 'window_days' => 30])
        ->and($waiting['id'])->not->toBeEmpty();
});

it('counts a stock-out and leaves removed variants out of the stock alerts', function () {
    [$a, $b] = stockedVariants([0, 4], 'dashstock');
    DB::table('inventories')->where('variant_id', $b)->update(['low_stock_threshold' => 4]);

    $data = dashboard()->assertOk()->json('data.inventory');
    // `a` has no threshold of its own: the store default (5) applies (INV-06), so an empty variant is also low.
    expect($data)->toBe(['low_stock_variants' => 2, 'out_of_stock_variants' => 1]);

    DB::table('product_variants')->where('id', $a)->update(['deleted_at' => now()]);
    Cache::flush();
    expect(dashboard()->json('data.inventory'))->toBe(['low_stock_variants' => 1, 'out_of_stock_variants' => 0]);
});

it('starts today and this month at midnight in the business timezone', function () {
    [$variant] = stockedVariants([20], 'dashzone');
    [$order] = confirmedOrder([$variant => 1], '8801711000010');
    $id = DB::table('orders')->where('public_id', $order['id'])->value('id');

    // 2026-11-30 19:00 UTC = 2026-12-01 01:00 in Dhaka: already "today" and "this month" there, still November in UTC.
    $this->travelTo(CarbonImmutable::parse('2026-12-01 05:00:00', 'Asia/Dhaka'));
    DB::table('orders')->where('id', $id)->update(['placed_at' => '2026-11-30 19:00:00']);
    Cache::flush();
    $data = dashboard()->json('data');
    expect($data['sales']['today']['orders'])->toBe(1)->and($data['sales']['month']['orders'])->toBe(1);

    // 2026-11-30 17:59 UTC = 2026-11-30 23:59 in Dhaka: yesterday and last month.
    DB::table('orders')->where('id', $id)->update(['placed_at' => '2026-11-30 17:59:00']);
    Cache::flush();
    $data = dashboard()->json('data');
    expect($data['sales']['today']['orders'])->toBe(0)->and($data['sales']['month']['orders'])->toBe(0)->and($data['sales']['total']['orders'])->toBe(1);
});

it('computes delivery success and the average hours from booking to delivery', function () {
    [$variant] = stockedVariants([20], 'dashdelivery');
    $ids = [];
    foreach (['8801711000021', '8801711000022', '8801711000023'] as $phone) {
        [$order] = confirmedOrder([$variant => 1], $phone);
        $shipment = bookedShipment($order['id']);
        moveShipment($shipment, 'picked-up')->assertOk();
        $ids[] = $shipment;
    }
    moveShipment($ids[0], 'delivered')->assertOk();
    moveShipment($ids[1], 'delivered')->assertOk();
    moveShipment($ids[2], 'returned')->assertOk();
    DB::table('shipments')->where('public_id', $ids[0])->update(['booked_at' => now()->subHours(10), 'delivered_at' => now()]);
    DB::table('shipments')->where('public_id', $ids[1])->update(['booked_at' => now()->subHours(25), 'delivered_at' => now()]);
    Cache::flush();

    $delivery = dashboard()->json('data.delivery');

    expect($delivery)->toMatchArray(['delivered' => 2, 'returned' => 1, 'in_flight' => 0, 'success_bp' => 6666, 'average_hours' => 17]);   // (10h + 25h) / 2 = 17.5h
});

it('serves a cached copy for a minute, then recomputes', function () {
    dashboard()->assertOk()->assertJsonPath('data.customers.total', 0);

    DB::table('customers')->insert(['public_id' => (string) Str::ulid(), 'phone' => '8801799999999', 'status' => 'active', 'locale' => 'bn', 'created_at' => now(), 'updated_at' => now()]);
    dashboard()->assertJsonPath('data.customers.total', 0);

    $this->travel(61)->seconds();
    dashboard()->assertJsonPath('data.customers.total', 1)->assertJsonPath('data.customers.new_this_month', 1);
});

it('is gated by reports.view', function () {
    foreach (['admin', 'accounts-manager', 'super-admin'] as $role) {
        dashboard($role)->assertOk();
    }
    foreach (['order-manager', 'customer-support', 'product-manager', 'delivery-manager', null] as $role) {
        dashboard($role)->assertForbidden();
    }
});

it('needs a staff token and refuses a customer token', function () {
    $this->getJson('/api/v1/admin/dashboard')->assertUnauthorized();

    actingAsCustomer();
    $this->getJson('/api/v1/admin/dashboard')->assertUnauthorized();
});
