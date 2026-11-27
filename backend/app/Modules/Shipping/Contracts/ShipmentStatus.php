<?php

namespace App\Modules\Shipping\Contracts;

/** The shipment machine of ADR-012 (`shipments.status`). Transitions: Support\ShipmentTransitions; diagram: APP_FLOW §7.3. */
enum ShipmentStatus: string
{
    case Pending = 'pending';
    case PickupRequested = 'pickup_requested';
    case PickedUp = 'picked_up';
    case InTransit = 'in_transit';
    case OutForDelivery = 'out_for_delivery';
    case Delivered = 'delivered';
    case DeliveryFailed = 'delivery_failed';
    case ReturnedToMerchant = 'returned_to_merchant';
    case Cancelled = 'cancelled';

    /** Still in our hands: nothing has been handed to the courier yet (stock is reserved, not deducted). */
    public function isBeforePickup(): bool
    {
        return $this === self::Pending || $this === self::PickupRequested;
    }

    /** The parcel has left the warehouse (or come back): stock was deducted at pickup. */
    public function isDispatched(): bool
    {
        return ! $this->isBeforePickup() && $this !== self::Cancelled;
    }

    /** Nothing more will happen to this parcel. */
    public function isFinal(): bool
    {
        return in_array($this, [self::Delivered, self::ReturnedToMerchant, self::Cancelled], true);
    }
}
