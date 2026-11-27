<?php

use App\Modules\Orders\Contracts\OrderStatus as S;
use App\Modules\Orders\Support\OrderDisplayStatus as D;
use App\Modules\Orders\Support\OrderTimeline;
use App\Modules\Orders\Support\OrderTransitions;
use Carbon\CarbonImmutable;

/** ADR-012 / APP_FLOW §7.1, written out independently of OrderTransitions::map(). */
const ORDER_ALLOWED = [
    'pending_payment' => ['confirmed', 'cancelled'],
    'pending_confirmation' => ['confirmed', 'cancelled'],
    'confirmed' => ['processing', 'cancelled'],
    'processing' => ['completed', 'cancelled'],
    'completed' => [],
    'cancelled' => [],
];

it('allows exactly the moves of the order diagram, for every from/to pair', function (S $from, S $to) {
    expect(OrderTransitions::allows($from, $to))->toBe(in_array($to->value, ORDER_ALLOWED[$from->value], true));
})->with(function () {
    foreach (S::cases() as $from) {
        foreach (S::cases() as $to) {
            yield "{$from->value} -> {$to->value}" => [$from, $to];
        }
    }
});

it('derives display_status from the four machines, first rule wins (APP_FLOW §7.5)', function (string $order, ?string $shipment, array $returns, bool $refunded, string $label) {
    expect(D::for($order, $shipment, $returns, $refunded))->toBe($label);
})->with([
    '1 refunded beats everything' => ['completed', 'delivered', ['received'], true, D::REFUNDED],
    '2 return received' => ['completed', 'delivered', ['received'], false, D::RETURNED],
    '2 any return received among several' => ['completed', 'delivered', ['rejected', 'received'], false, D::RETURNED],
    '3 return requested' => ['completed', 'delivered', ['requested'], false, D::RETURN_REQUESTED],
    '3 return approved' => ['completed', 'delivered', ['approved'], false, D::RETURN_REQUESTED],
    '3 return pickup arranged' => ['completed', 'delivered', ['pickup_arranged'], false, D::RETURN_REQUESTED],
    '3 rejected return is ignored' => ['completed', 'delivered', ['rejected'], false, D::DELIVERED],
    '4 cancelled' => ['cancelled', null, [], false, D::CANCELLED],
    '4 cancelled beats a shipment' => ['cancelled', 'returned_to_merchant', [], false, D::CANCELLED],
    '5 delivered' => ['processing', 'delivered', [], false, D::DELIVERED],
    '6 out for delivery' => ['processing', 'out_for_delivery', [], false, D::OUT_FOR_DELIVERY],
    '7 picked up' => ['processing', 'picked_up', [], false, D::SHIPPED],
    '7 in transit' => ['processing', 'in_transit', [], false, D::SHIPPED],
    '7 delivery failed' => ['processing', 'delivery_failed', [], false, D::SHIPPED],
    '8 shipment pending' => ['processing', 'pending', [], false, D::READY_TO_SHIP],
    '8 pickup requested' => ['processing', 'pickup_requested', [], false, D::READY_TO_SHIP],
    '9 processing' => ['processing', null, [], false, D::PROCESSING],
    '9 processing, shipment cancelled' => ['processing', 'cancelled', [], false, D::PROCESSING],
    '10 confirmed' => ['confirmed', null, [], false, D::CONFIRMED],
    '11 pending confirmation' => ['pending_confirmation', null, [], false, D::PENDING_CONFIRMATION],
    '12 pending payment' => ['pending_payment', null, [], false, D::PENDING_PAYMENT],
    'completed without a shipment record' => ['completed', null, [], false, D::DELIVERED],
]);

it('refuses an unknown order status', function () {
    D::for('lost');
})->throws(InvalidArgumentException::class);

it('builds the timeline from history, one entry per change of label', function () {
    $t = CarbonImmutable::parse('2026-11-27 10:00:00');
    $row = fn (string $machine, string $to, int $minutes, ?string $note = null) => ['machine' => $machine, 'to_status' => $to, 'created_at' => $t->addMinutes($minutes), 'note' => $note];

    expect(OrderTimeline::build([
        $row('order', 'pending_confirmation', 0, 'Order placed'),
        $row('payment', 'pending', 0),                     // COD payment: no change of label
        $row('order', 'confirmed', 30, 'Called the customer'),
        $row('order', 'processing', 60),
        $row('shipment', 'pending', 90),
        $row('shipment', 'pickup_requested', 95),          // still Ready to Ship
        $row('shipment', 'picked_up', 120),
        $row('shipment', 'out_for_delivery', 1440),
        $row('shipment', 'delivered', 1500),
        $row('payment', 'paid', 1500),
        $row('order', 'completed', 1501),                  // still Delivered
    ]))->toBe([
        ['display_status' => D::PENDING_CONFIRMATION, 'occurred_at' => '2026-11-27T10:00:00+00:00', 'note' => 'Order placed'],
        ['display_status' => D::CONFIRMED, 'occurred_at' => '2026-11-27T10:30:00+00:00', 'note' => 'Called the customer'],
        ['display_status' => D::PROCESSING, 'occurred_at' => '2026-11-27T11:00:00+00:00', 'note' => null],
        ['display_status' => D::READY_TO_SHIP, 'occurred_at' => '2026-11-27T11:30:00+00:00', 'note' => null],
        ['display_status' => D::SHIPPED, 'occurred_at' => '2026-11-27T12:00:00+00:00', 'note' => null],
        ['display_status' => D::OUT_FOR_DELIVERY, 'occurred_at' => '2026-11-28T10:00:00+00:00', 'note' => null],
        ['display_status' => D::DELIVERED, 'occurred_at' => '2026-11-28T11:00:00+00:00', 'note' => null],
    ]);

    expect(OrderTimeline::build([
        $row('order', 'pending_confirmation', 0),
        $row('payment', 'pending', 0),
        $row('order', 'cancelled', 5, 'Customer changed their mind'),
        $row('payment', 'cancelled', 5),
    ]))->toBe([
        ['display_status' => D::PENDING_CONFIRMATION, 'occurred_at' => '2026-11-27T10:00:00+00:00', 'note' => null],
        ['display_status' => D::CANCELLED, 'occurred_at' => '2026-11-27T10:05:00+00:00', 'note' => 'Customer changed their mind'],
    ]);
});
