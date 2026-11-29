<?php

namespace App\Modules\Returns\Listeners;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Payments\Events\RefundCompleted;
use App\Modules\Returns\Actions\RefundReturn;
use App\Modules\Returns\Contracts\ReturnStatus;
use App\Modules\Returns\Models\OrderReturn;
use App\Modules\Returns\Support\ReturnStateMachine;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;

/**
 * RET-03 gateway path: a refund for a return completed later (the provider confirmed it), so the return moves
 * received -> refunded now. A manual refund already moved it in RefundReturn: then the return is no longer
 * `received` and nothing happens (also for a replayed event).
 */
class MarkReturnRefunded
{
    public function __construct(private ReturnStateMachine $machine) {}

    public function handle(RefundCompleted $event): void
    {
        if ($event->returnId === null) {
            return;
        }

        DB::transaction(function () use ($event) {
            $return = OrderReturn::query()->whereKey($event->returnId)->lockForUpdate()->first();
            if ($return === null || $return->status !== ReturnStatus::Received) {
                return;
            }

            $actor = $event->staffId === null ? Actor::system() : Actor::staff($event->staffId);
            RefundReturn::markRefunded($this->machine, $return, $actor, Money::fromPoisha($event->amount));
        }, 3);
    }
}
