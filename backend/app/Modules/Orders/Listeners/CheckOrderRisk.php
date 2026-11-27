<?php

namespace App\Modules\Orders\Listeners;

use App\Modules\Orders\Actions\RecordOrderRisk;
use App\Modules\Orders\Events\OrderPlaced;
use Illuminate\Contracts\Queue\ShouldQueue;

/** ORD-07: records the risk decision of a COD order after it is placed. Queued, retried, idempotent. */
class CheckOrderRisk implements ShouldQueue
{
    public bool $afterCommit = true;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [10, 60, 300];

    public function __construct(private RecordOrderRisk $risk) {}

    public function handle(OrderPlaced $event): void
    {
        if ($event->paymentMethod === 'cod') {
            $this->risk->handle($event->orderId);
        }
    }
}
