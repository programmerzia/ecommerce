<?php

use App\Modules\Shipping\Contracts\ShipmentStatus as S;
use App\Modules\Shipping\Support\ShipmentTransitions;

/**
 * ADR-012 / APP_FLOW §7.3, written out independently of ShipmentTransitions::map(): the diagram's steps plus the
 * forward skips once the parcel is with the courier. Never past the pickup, never backwards except the reattempt.
 */
const SHIPMENT_ALLOWED = [
    'pending' => ['pickup_requested', 'picked_up', 'cancelled'],
    'pickup_requested' => ['picked_up', 'cancelled'],
    'picked_up' => ['in_transit', 'out_for_delivery', 'delivered', 'delivery_failed', 'returned_to_merchant'],
    'in_transit' => ['out_for_delivery', 'delivered', 'delivery_failed', 'returned_to_merchant'],
    'out_for_delivery' => ['delivered', 'delivery_failed'],
    'delivery_failed' => ['out_for_delivery', 'returned_to_merchant'],
    'delivered' => [],
    'returned_to_merchant' => [],
    'cancelled' => [],
];

it('allows exactly the moves of the shipment diagram, for every from/to pair', function (S $from, S $to) {
    expect(ShipmentTransitions::allows($from, $to))->toBe(in_array($to->value, SHIPMENT_ALLOWED[$from->value], true));
})->with(function () {
    foreach (S::cases() as $from) {
        foreach (S::cases() as $to) {
            yield "{$from->value} -> {$to->value}" => [$from, $to];
        }
    }
});

it('only leaves the warehouse through picked_up, so stock is always committed there', function () {
    foreach (S::cases() as $from) {
        foreach (ShipmentTransitions::map()[$from->value] as $to) {
            if ($from->isBeforePickup() && $to->isDispatched()) {
                expect($to)->toBe(S::PickedUp, "{$from->value} -> {$to->value}");
            }
        }
    }
});

it('classifies the states', function () {
    expect(array_values(array_map(fn (S $s) => $s->value, array_filter(S::cases(), fn (S $s) => $s->isDispatched()))))
        ->toBe(['picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'delivery_failed', 'returned_to_merchant'])
        ->and(array_values(array_map(fn (S $s) => $s->value, array_filter(S::cases(), fn (S $s) => $s->isFinal()))))
        ->toBe(['delivered', 'returned_to_merchant', 'cancelled']);
});
