<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Orders\Models\OrderStatusHistory;
use InvalidArgumentException;

class HistoryRecorder implements OrderHistory
{
    private const MACHINES = [self::MACHINE_ORDER, self::MACHINE_PAYMENT, self::MACHINE_SHIPMENT, self::MACHINE_RETURN];

    public function record(int $orderId, string $machine, ?string $fromStatus, string $toStatus, Actor $actor, ?string $note = null): void
    {
        if (! in_array($machine, self::MACHINES, true)) {
            throw new InvalidArgumentException("Unknown machine [{$machine}].");
        }

        OrderStatusHistory::query()->create([
            'order_id' => $orderId,
            'machine' => $machine,
            'from_status' => $fromStatus,
            'to_status' => $toStatus,
            'actor_type' => $actor->type,
            'actor_id' => $actor->id,
            'note' => $note === null ? null : mb_substr($note, 0, 500),
        ]);
    }
}
