<?php

namespace App\Modules\Returns\Actions;

use App\Modules\Inventory\Contracts\RestockReason;
use App\Modules\Inventory\Contracts\StockLedger;
use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderReturnSource;
use App\Modules\Returns\Contracts\ReturnStatus;
use App\Modules\Returns\Events\ReturnReceived;
use App\Modules\Returns\Models\OrderReturn;
use App\Modules\Returns\Models\ReturnItem;
use App\Modules\Returns\Support\DeliveryRefund;
use App\Modules\Returns\Support\RefundCalculator;
use App\Modules\Returns\Support\ReturnStateMachine;
use App\Platform\Http\ApiException;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;

/**
 * RET-02, POST /admin/returns/{id}/receive: the parcel is inspected at the warehouse (approved / pickup_arranged ->
 * received). Per item staff record how many units are resellable and how many damaged:
 *
 *   resellable -> StockLedger::restock (a `return` movement, referenced `return` / return public id)
 *   damaged    -> StockLedger::recordDamage (a `damage` movement, no counter change)
 *   both       -> order_items.returned_quantity += received (Orders' OrderReturnSource)
 *
 * The refund is recomputed on the received units (RefundCalculator) plus the delivery charge when DeliveryRefund
 * says so. All in one transaction, after the status compare-and-set, so it happens exactly once.
 */
class ReceiveReturn
{
    public function __construct(
        private ReturnStateMachine $machine,
        private StockLedger $stock,
        private OrderReturnSource $orders,
    ) {}

    /** @param  array<int, array{resellable_quantity: int, damaged_quantity: int}>  $counts  return item id => units */
    public function handle(string $publicId, int $staffId, array $counts, ?string $note): OrderReturn
    {
        return DB::transaction(function () use ($publicId, $staffId, $counts, $note) {
            $return = ReviewReturn::locked($publicId);
            $order = $this->orders->findById($return->order_id, lock: true);
            $items = ReturnItem::query()->where('return_id', $return->id)->orderBy('id')->get();

            $errors = [];
            foreach ($counts as $itemId => $c) {
                $item = $items->firstWhere('id', $itemId);
                if ($item === null) {
                    $errors['items'][] = __('An item is not part of this return.');
                } elseif ($item->quantity < $c['resellable_quantity'] + $c['damaged_quantity']) {
                    $errors["items.{$itemId}"][] = __('More units were received than the customer asked to return.');
                }
            }
            if ($errors !== []) {
                throw new ApiException('VALIDATION_FAILED', __('The received quantities are not valid.'), 422, $errors);
            }

            $this->machine->move($return, [ReturnStatus::Approved, ReturnStatus::PickupArranged], ReturnStatus::Received, Actor::staff($staffId), $note, [
                'received_by' => $staffId, 'received_at' => now(),
            ]);

            $itemsTotal = Money::zero();
            $reasons = [];
            foreach ($items as $item) {
                $resellable = (int) ($counts[$item->id]['resellable_quantity'] ?? 0);
                $damaged = (int) ($counts[$item->id]['damaged_quantity'] ?? 0);
                $received = $resellable + $damaged;

                $line = $order->item($item->order_item_id);
                $amount = RefundCalculator::forUnits($line, $order->taxInclusive, $line->returnedQuantity, $received);
                $itemsTotal = $itemsTotal->plus($amount);
                if ($received > 0) {
                    $reasons[] = $item->reason_code;
                }

                $item->update(['resellable_quantity' => $resellable, 'damaged_quantity' => $damaged, 'refund_amount' => $amount]);

                if ($resellable > 0) {
                    $this->stock->restock($item->variant_id, $resellable, RestockReason::Return, 'return', $return->public_id, $staffId, $return->return_number);
                }
                if ($damaged > 0) {
                    $this->stock->recordDamage($item->variant_id, $damaged, 'return', $return->public_id, $staffId, $return->return_number);
                }
                $this->orders->recordReturned($return->order_id, $item->order_item_id, $received);
            }

            // Every line's returned units after this receive (the order lock is held, so this read is current).
            $after = $this->orders->findById($return->order_id);
            $covered = [];
            foreach ($after->items as $line) {
                $covered[$line->id] = $line->returnedQuantity;
            }
            $delivery = DeliveryRefund::for($after, $covered, $reasons, DeliveryRefund::alreadyRefunded($return->order_id, $return->id));

            $return->update(['items_refund_total' => $itemsTotal, 'delivery_refund' => $delivery, 'refund_total' => $itemsTotal->plus($delivery)]);

            ReturnReceived::dispatch($return->id, $return->public_id, $return->return_number, $return->order_id, $return->customer_id, $return->customer_phone, $return->refund_total->poisha);

            return $return;
        }, 3);
    }
}
