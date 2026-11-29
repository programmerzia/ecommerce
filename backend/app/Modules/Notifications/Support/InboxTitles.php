<?php

namespace App\Modules\Notifications\Support;

/** Inbox headline per event, in either language. Literal keys so the translation scan finds them. */
final class InboxTitles
{
    public static function for(string $event, string $locale): string
    {
        $title = match ($event) {
            NotificationEvents::ORDER_PLACED => __('Order received', [], $locale),
            NotificationEvents::ORDER_CONFIRMED => __('Order confirmed', [], $locale),
            NotificationEvents::ORDER_CANCELLED => __('Order cancelled', [], $locale),
            NotificationEvents::SHIPMENT_DISPATCHED => __('Order shipped', [], $locale),
            NotificationEvents::SHIPMENT_OUT_FOR_DELIVERY => __('Out for delivery', [], $locale),
            NotificationEvents::SHIPMENT_DELIVERED => __('Order delivered', [], $locale),
            NotificationEvents::SHIPMENT_RETURNED => __('Shipment returned', [], $locale),
            default => __('Order update', [], $locale),
        };

        return $title;
    }
}
