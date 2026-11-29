<?php

namespace App\Modules\Orders\Support;

/**
 * The customer-facing label of an order (APP_FLOW §7.5, ADR-012): derived from the four machines,
 * first matching rule wins. Pure; the only place the 12 labels are computed.
 */
final class OrderDisplayStatus
{
    public const REFUNDED = 'Refunded';

    public const RETURNED = 'Returned';

    public const RETURN_REQUESTED = 'Return Requested';

    public const CANCELLED = 'Cancelled';

    public const DELIVERED = 'Delivered';

    public const OUT_FOR_DELIVERY = 'Out for Delivery';

    public const SHIPPED = 'Shipped';

    public const READY_TO_SHIP = 'Ready to Ship';

    public const PROCESSING = 'Processing';

    public const CONFIRMED = 'Confirmed';

    public const PENDING_CONFIRMATION = 'Pending Confirmation';

    public const PENDING_PAYMENT = 'Pending Payment';

    /**
     * @param  string  $orderStatus  `orders.status`
     * @param  string|null  $latestShipmentStatus  status of the most recent shipment, null when none
     * @param  list<string>  $returnStatuses  status of every return of the order
     * @param  bool  $fullyRefunded  a completed refund covers the whole order
     */
    public static function for(string $orderStatus, ?string $latestShipmentStatus = null, array $returnStatuses = [], bool $fullyRefunded = false): string
    {
        return match (true) {
            $fullyRefunded => self::REFUNDED,
            array_intersect(['received', 'refunded'], $returnStatuses) !== [] => self::RETURNED,
            array_intersect(['requested', 'approved', 'pickup_arranged'], $returnStatuses) !== [] => self::RETURN_REQUESTED,
            $orderStatus === 'cancelled' => self::CANCELLED,
            // Not in the SRS list: a parcel the customer refused or the courier could not deliver, back with us.
            $latestShipmentStatus === 'returned_to_merchant' => self::RETURNED,
            $latestShipmentStatus === 'delivered' => self::DELIVERED,
            $latestShipmentStatus === 'out_for_delivery' => self::OUT_FOR_DELIVERY,
            in_array($latestShipmentStatus, ['picked_up', 'in_transit', 'delivery_failed'], true) => self::SHIPPED,
            in_array($latestShipmentStatus, ['pending', 'pickup_requested'], true) => self::READY_TO_SHIP,
            $orderStatus === 'processing' => self::PROCESSING,
            $orderStatus === 'confirmed' => self::CONFIRMED,
            $orderStatus === 'pending_confirmation' => self::PENDING_CONFIRMATION,
            $orderStatus === 'pending_payment' => self::PENDING_PAYMENT,
            // completed with no shipment record (an order completed before Shipping existed): the order is done.
            $orderStatus === 'completed' => self::DELIVERED,
            default => throw new \InvalidArgumentException("Unknown order status [{$orderStatus}]."),
        };
    }
}
