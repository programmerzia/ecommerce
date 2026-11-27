<?php

namespace App\Modules\Orders\Support;

use Carbon\CarbonInterface;

/**
 * The customer timeline, built from `order_status_history` by replaying the rows in order and keeping the
 * state of the four machines: one entry each time the display status changes. Rows that do not change the
 * label (a COD payment created as `pending`, for instance) add nothing. Pure.
 */
final class OrderTimeline
{
    /**
     * @param  iterable<array{machine: string, to_status: string, created_at: CarbonInterface, note: ?string}>  $history  oldest first
     * @return list<array{display_status: string, occurred_at: string, note: ?string}>
     */
    public static function build(iterable $history): array
    {
        $order = null;
        $shipment = null;
        $returns = null;
        $refunded = false;
        $entries = [];
        $last = null;

        foreach ($history as $row) {
            match ($row['machine']) {
                'order' => $order = $row['to_status'],
                'shipment' => $shipment = $row['to_status'],
                'return' => $returns = $row['to_status'],
                'payment' => $refunded = $row['to_status'] === 'refunded',
                default => null,
            };

            if ($order === null) {
                continue;
            }

            $label = OrderDisplayStatus::for($order, $shipment, $returns === null ? [] : [$returns], $refunded);
            if ($label !== $last) {
                $entries[] = ['display_status' => $label, 'occurred_at' => $row['created_at']->toIso8601String(), 'note' => $row['note']];
                $last = $label;
            }
        }

        return $entries;
    }
}
