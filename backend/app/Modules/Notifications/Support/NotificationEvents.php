<?php

namespace App\Modules\Notifications\Support;

/**
 * The events a template can be written for, and the placeholders each one may use. Templates are validated against
 * this list, so an admin cannot save `{ordr_number}` and send a message with a hole in it.
 */
final class NotificationEvents
{
    public const ORDER_PLACED = 'order.placed';

    public const ORDER_CONFIRMED = 'order.confirmed';

    public const ORDER_CANCELLED = 'order.cancelled';

    public const SHIPMENT_DISPATCHED = 'shipment.dispatched';

    public const SHIPMENT_OUT_FOR_DELIVERY = 'shipment.out_for_delivery';

    public const SHIPMENT_DELIVERED = 'shipment.delivered';

    public const SHIPMENT_RETURNED = 'shipment.returned';

    public const SUPPORT_REPLY = 'support_reply';

    private const ORDER = ['store', 'store_phone', 'name', 'order_number', 'total'];

    private const SHIPMENT = ['store', 'store_phone', 'name', 'order_number', 'total', 'courier', 'tracking_number', 'tracking_url'];

    /** @return array<string, list<string>> event => allowed placeholders */
    public static function placeholders(): array
    {
        return [
            self::ORDER_PLACED => self::ORDER,
            self::ORDER_CONFIRMED => self::ORDER,
            self::ORDER_CANCELLED => self::ORDER,
            self::SHIPMENT_DISPATCHED => self::SHIPMENT,
            self::SHIPMENT_OUT_FOR_DELIVERY => self::SHIPMENT,
            self::SHIPMENT_DELIVERED => self::SHIPMENT,
            self::SHIPMENT_RETURNED => self::SHIPMENT,
            self::SUPPORT_REPLY => ['store', 'store_phone', 'name', 'ticket_number'],
        ];
    }

    /** @return list<string> */
    public static function allowed(string $event): array
    {
        return self::placeholders()[$event] ?? [];
    }
}
