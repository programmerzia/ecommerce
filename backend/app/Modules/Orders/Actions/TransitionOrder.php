<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Orders\Contracts\OrderLifecycle;
use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Orders\Events\OrderCancelled;
use App\Modules\Orders\Events\OrderConfirmed;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\VendorOrder;
use App\Modules\Orders\Support\OrderTransitions;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/** OrderLifecycle: see the contract. */
class TransitionOrder implements OrderLifecycle
{
    public function __construct(private OrderHistory $history) {}

    public function transition(string $orderPublicId, OrderStatus $to, Actor $actor, ?string $note = null, ?OrderStatus $expectedFrom = null): OrderStatus
    {
        return DB::transaction(function () use ($orderPublicId, $to, $actor, $note, $expectedFrom) {
            $order = Order::query()->where('public_id', $orderPublicId)->first(['id', 'public_id', 'status']);
            if ($order === null) {
                throw new ApiException('NOT_FOUND', __('Order not found.'), 404);
            }

            $from = $order->status;
            if (($expectedFrom !== null && $from !== $expectedFrom) || ! OrderTransitions::allows($from, $to)) {
                throw $this->illegal($from, $to);
            }

            $now = now();
            $changes = ['status' => $to->value, 'updated_at' => $now];
            if ($to === OrderStatus::Confirmed) {
                $changes['confirmed_at'] = $now;
            }
            if ($to === OrderStatus::Cancelled) {
                $changes['cancelled_at'] = $now;
                $changes['cancel_reason'] = $note === null ? null : mb_substr($note, 0, 500);
            }

            // The compare-and-set: zero rows means another request moved the order after we read it.
            $affected = DB::table('orders')->where('id', $order->id)->where('status', $from->value)->update($changes);
            if ($affected !== 1) {
                throw $this->illegal(Order::query()->whereKey($order->id)->value('status'), $to);   // cast to OrderStatus
            }

            VendorOrder::query()->where('order_id', $order->id)->update(['status' => $to->value]);
            $this->history->record($order->id, OrderHistory::MACHINE_ORDER, $from->value, $to->value, $actor, $note);
            Audit::record('order.status_changed', $order, ['status' => $from->value], ['status' => $to->value, 'note' => $note]);

            match ($to) {
                OrderStatus::Confirmed => OrderConfirmed::dispatch($order->id, $order->public_id, $from->value),
                OrderStatus::Cancelled => OrderCancelled::dispatch($order->id, $order->public_id, $from->value, $note),
                default => null,
            };

            return $to;
        });
    }

    public function statusOf(string $orderPublicId): ?OrderStatus
    {
        return Order::query()->where('public_id', $orderPublicId)->value('status');   // cast to OrderStatus
    }

    private function illegal(OrderStatus $from, OrderStatus $to): ApiException
    {
        return new ApiException('INVALID_STATUS_TRANSITION', __('An order cannot move from :from to :to.', ['from' => $from->value, 'to' => $to->value]), 409, [
            'from' => $from->value, 'to' => $to->value,
        ]);
    }
}
