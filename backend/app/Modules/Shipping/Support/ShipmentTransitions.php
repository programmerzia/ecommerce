<?php

namespace App\Modules\Shipping\Support;

use App\Modules\Shipping\Contracts\ShipmentStatus as S;

/**
 * The shipment transition map (ADR-012, APP_FLOW §7.3). The only place the allowed moves are listed.
 *
 * Besides the diagram's single steps, a parcel may skip forward once it is with the courier (picked up ->
 * delivered, in transit -> returned ...): couriers do not report every intermediate scan, and staff recording
 * a manual shipment (SHP-11) record only what they learn. It never skips the pickup itself, so stock is always
 * deducted at `picked_up` (ADR-013), and it never moves backwards except the reattempt after a failed delivery.
 */
final class ShipmentTransitions
{
    /** @return array<string, list<S>> from => allowed targets */
    public static function map(): array
    {
        return [
            S::Pending->value => [S::PickupRequested, S::PickedUp, S::Cancelled],
            S::PickupRequested->value => [S::PickedUp, S::Cancelled],
            S::PickedUp->value => [S::InTransit, S::OutForDelivery, S::Delivered, S::DeliveryFailed, S::ReturnedToMerchant],
            S::InTransit->value => [S::OutForDelivery, S::Delivered, S::DeliveryFailed, S::ReturnedToMerchant],
            S::OutForDelivery->value => [S::Delivered, S::DeliveryFailed],
            S::DeliveryFailed->value => [S::OutForDelivery, S::ReturnedToMerchant],
            S::Delivered->value => [],
            S::ReturnedToMerchant->value => [],
            S::Cancelled->value => [],
        ];
    }

    public static function allows(S $from, S $to): bool
    {
        return in_array($to, self::map()[$from->value], true);
    }
}
