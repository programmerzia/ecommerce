<?php

require_once __DIR__.'/ShippingHelpers.php';

use Illuminate\Support\Facades\DB;

/* SHP-10 (reduced): the shipment list with filters and counts, and bulk status moves. */

/**
 * Three orders with a shipment each: A and B inside Dhaka (A: Steadfast, B: Pathao), C outside Dhaka (Steadfast).
 *
 * @return array{0: array<string, mixed>, 1: array<string, mixed>, 2: array<string, mixed>, 3: string, 4: string, 5: string} orders then shipment ids
 */
function threeShipments(): array
{
    [$v] = stockedVariants([50]);
    [$a] = confirmedOrder([$v => 1], '8801711000001');
    [$b] = confirmedOrder([$v => 1], '8801711000002');
    [$c] = confirmedOrder([$v => 1], '8801711000003');
    DB::table('orders')->where('public_id', $c['id'])->update(['delivery_zone_code' => 'outside_dhaka']);
    foreach ([$a, $b, $c] as $i => $order) {
        DB::table('orders')->where('public_id', $order['id'])->update(['customer_phone' => '880171100000'.($i + 1)]);
    }

    $sa = bookedShipment($a['id'], ['courier_name' => 'Steadfast', 'consignment_id' => 'SF-A1']);
    $sb = bookedShipment($b['id'], ['courier_name' => 'Pathao', 'consignment_id' => 'PT-B2']);
    $sc = bookedShipment($c['id'], ['courier_name' => 'Steadfast', 'consignment_id' => 'SF-C3']);

    return [$a, $b, $c, $sa, $sb, $sc];
}

describe('list', function () {
    it('lists shipments with their order, filters and counts per status', function () {
        [$a, $b, $c, $sa, $sb, $sc] = threeShipments();
        moveShipment($sa, 'picked-up')->assertOk();
        moveShipment($sb, 'picked-up')->assertOk();
        moveShipment($sb, 'delivered')->assertOk();
        asRole('delivery-manager');
        $ids = fn (string $qs) => array_column($this->getJson('/api/v1/admin/shipments'.$qs)->assertOk()->json('data'), 'id');

        $all = $this->getJson('/api/v1/admin/shipments')->assertOk();
        expect($ids(''))->toBe([$sc, $sb, $sa])
            ->and($all->json('meta'))->toMatchArray(['total' => 3, 'current_page' => 1])
            ->and($all->json('meta.counts'))->toMatchArray(['pending' => 1, 'picked_up' => 1, 'delivered' => 1, 'cancelled' => 0])
            ->and($all->json('data.2'))->toMatchArray([
                'id' => $sa, 'courier' => 'manual', 'courier_name' => 'Steadfast', 'consignment_id' => 'SF-A1', 'status' => 'picked_up', 'cod_settled' => false,
            ])
            ->and($all->json('data.2.order'))->toMatchArray([
                'id' => $a['id'], 'order_number' => $a['order_number'], 'customer_phone' => '8801711000001', 'delivery_zone_code' => 'inside_dhaka',
            ])
            ->and($all->json('data.2.cod_amount.amount'))->toBe($a['grand_total']['amount']);

        expect($ids('?status=picked_up'))->toBe([$sa])
            ->and($ids('?status=delivered'))->toBe([$sb])
            ->and($ids('?zone=outside_dhaka'))->toBe([$sc])
            ->and($ids('?q=PT-B'))->toBe([$sb])
            ->and($ids('?q='.$c['order_number']))->toBe([$sc])
            ->and($ids('?q=1711000001'))->toBe([$sa])
            ->and($ids('?q=%25'))->toBe([])
            ->and($ids('?date_from='.now()->addDay()->toDateString()))->toBe([])
            ->and($ids('?date_from='.now()->toDateString().'&date_to='.now()->toDateString()))->toBe([$sc, $sb, $sa])
            ->and($ids('?sort=consignment_id'))->toBe([$sb, $sa, $sc])
            ->and(array_column($this->getJson('/api/v1/admin/shipments?sort=-consignment_id')->json('data'), 'consignment_id'))->toBe(['SF-C3', 'SF-A1', 'PT-B2']);

        // The counts follow the other filters but ignore the status filter, so the tabs always add up.
        $counted = $this->getJson('/api/v1/admin/shipments?status=delivered&zone=inside_dhaka')->assertOk();
        expect($counted->json('meta.total'))->toBe(1)->and($counted->json('meta.counts'))->toMatchArray(['picked_up' => 1, 'delivered' => 1, 'pending' => 0]);
        $this->getJson('/api/v1/admin/shipments?status=lost')->assertStatus(422);
        $this->getJson('/api/v1/admin/shipments?sort=cod_fee')->assertStatus(422);
    });

    it('finds delivered COD shipments that are not settled yet', function () {
        [$a, $b, $c, $sa, $sb, $sc] = threeShipments();
        foreach ([$sa, $sb] as $id) {
            moveShipment($id, 'picked-up')->assertOk();
            moveShipment($id, 'delivered')->assertOk();
        }
        // $sa is settled in a statement.
        $courierId = DB::table('couriers')->value('id');
        $settlement = DB::table('cod_settlements')->insertGetId([
            'courier_id' => $courierId, 'reference' => 'STMT-1', 'period_start' => now()->toDateString(), 'period_end' => now()->toDateString(),
            'created_at' => now(), 'updated_at' => now(),
        ]);
        DB::table('cod_settlement_items')->insert([
            'cod_settlement_id' => $settlement, 'shipment_id' => DB::table('shipments')->where('public_id', $sa)->value('id'),
            'expected' => '100.00', 'collected' => '100.00', 'created_at' => now(), 'updated_at' => now(),
        ]);
        asRole('delivery-manager');

        $res = $this->getJson('/api/v1/admin/shipments?cod_unsettled=1')->assertOk();
        expect(array_column($res->json('data'), 'id'))->toBe([$sb])
            ->and(array_column($this->getJson('/api/v1/admin/shipments?status=delivered')->json('data'), 'cod_settled', 'id'))->toBe([$sb => false, $sa => true]);
    });

    it('needs shipments.view', function () {
        asRole('customer-support');
        $this->getJson('/api/v1/admin/shipments')->assertForbidden();
        $this->postJson('/api/v1/admin/shipments/bulk', ['ids' => ['01HZZZZZZZZZZZZZZZZZZZZZZZ'], 'action' => 'picked-up'])->assertForbidden();
        asRole('order-manager');   // views orders and shipments, cannot manage them
        $this->postJson('/api/v1/admin/shipments/bulk', ['ids' => ['01HZZZZZZZZZZZZZZZZZZZZZZZ'], 'action' => 'picked-up'])->assertForbidden();
    });
});

describe('bulk', function () {
    it('moves every shipment through the machine and reports each result', function () {
        [$a, $b, $c, $sa, $sb, $sc] = threeShipments();
        moveShipment($sc, 'picked-up')->assertOk();
        moveShipment($sc, 'delivered')->assertOk();   // final: cannot be picked up again
        asRole('delivery-manager');

        $res = $this->postJson('/api/v1/admin/shipments/bulk', ['ids' => [$sa, $sb, $sc, '01HZZZZZZZZZZZZZZZZZZZZZZZ'], 'action' => 'picked-up', 'note' => 'Morning run'])->assertOk();

        expect($res->json('data'))->toMatchArray(['action' => 'picked-up', 'total' => 4, 'succeeded' => 2, 'failed' => 2])
            ->and($res->json('data.results.0'))->toMatchArray(['id' => $sa, 'success' => true, 'message' => 'Shipment updated'])
            ->and($res->json('data.results.2'))->toMatchArray(['id' => $sc, 'success' => false, 'code' => 'INVALID_STATUS_TRANSITION'])
            ->and($res->json('data.results.3'))->toMatchArray(['success' => false, 'code' => 'NOT_FOUND']);
        expect(DB::table('shipments')->whereIn('public_id', [$sa, $sb])->pluck('status')->unique()->all())->toBe(['picked_up'])
            ->and(stockOf((int) DB::table('product_variants')->value('id'))['on_hand'])->toBe(47)   // one unit committed at each pickup, three parcels
            ->and(DB::table('shipment_tracking_events')->where('message', 'Morning run')->count())->toBe(2);

        // Repeating a move is harmless and says so.
        $again = $this->postJson('/api/v1/admin/shipments/bulk', ['ids' => [$sa], 'action' => 'picked-up'])->assertOk();
        expect($again->json('data.results.0.message'))->toBe('Shipment already in that status');
    });

    it('validates the action and the ids', function (array $body) {
        asRole('delivery-manager');
        $this->postJson('/api/v1/admin/shipments/bulk', $body)->assertStatus(422)->assertJsonPath('code', 'VALIDATION_FAILED');
    })->with([
        'delivered is not a bulk move' => [['ids' => ['01HZZZZZZZZZZZZZZZZZZZZZZZ'], 'action' => 'delivered']],
        'no ids' => [['ids' => [], 'action' => 'picked-up']],
        'not a ulid' => [['ids' => ['x'], 'action' => 'picked-up']],
    ]);

    it('takes at most 100 ids', function () {
        asRole('delivery-manager');
        $ids = array_map(fn () => (string) str()->ulid(), range(1, 101));
        $this->postJson('/api/v1/admin/shipments/bulk', ['ids' => $ids, 'action' => 'in-transit'])->assertStatus(422)->assertJsonValidationErrors('ids', 'errors');
    });
});
