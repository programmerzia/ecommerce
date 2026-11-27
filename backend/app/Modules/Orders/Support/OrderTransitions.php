<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\OrderStatus;

/** The order transition map (ADR-012, APP_FLOW §7.1). The only place the allowed moves are listed. */
final class OrderTransitions
{
    /** @return array<string, list<OrderStatus>> from => allowed targets */
    public static function map(): array
    {
        return [
            OrderStatus::PendingPayment->value => [OrderStatus::Confirmed, OrderStatus::Cancelled],
            OrderStatus::PendingConfirmation->value => [OrderStatus::Confirmed, OrderStatus::Cancelled],
            OrderStatus::Confirmed->value => [OrderStatus::Processing, OrderStatus::Cancelled],
            OrderStatus::Processing->value => [OrderStatus::Completed, OrderStatus::Cancelled],
            OrderStatus::Completed->value => [],
            OrderStatus::Cancelled->value => [],
        ];
    }

    public static function allows(OrderStatus $from, OrderStatus $to): bool
    {
        return in_array($to, self::map()[$from->value], true);
    }
}
