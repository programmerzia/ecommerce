<?php

namespace App\Modules\Returns\Actions;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Payments\Contracts\PaymentRefunds;
use App\Modules\Payments\Contracts\RefundRequest;
use App\Modules\Payments\Contracts\RefundStatus;
use App\Modules\Returns\Contracts\ReturnStatus;
use App\Modules\Returns\Events\ReturnRefunded;
use App\Modules\Returns\Models\OrderReturn;
use App\Modules\Returns\Support\ReturnStateMachine;
use App\Platform\Http\ApiException;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;

/**
 * RET-03, POST /admin/returns/{id}/refund: pays a received return back through Payments (PaymentRefunds), at most
 * its server-computed `refund_total` (default: all of it). A manual refund completes at once and the return moves
 * received -> refunded in the same transaction; a gateway refund stays pending and MarkReturnRefunded moves the
 * return when RefundCompleted arrives.
 */
class RefundReturn
{
    public function __construct(private PaymentRefunds $refunds, private ReturnStateMachine $machine) {}

    public function handle(string $publicId, int $staffId, ?int $amount, string $method, ?string $reference, ?string $note): OrderReturn
    {
        return DB::transaction(function () use ($publicId, $staffId, $amount, $method, $reference, $note) {
            $return = ReviewReturn::locked($publicId);
            if ($return->status !== ReturnStatus::Received) {
                throw ReturnStateMachine::illegal($return->status, ReturnStatus::Refunded);
            }

            $money = $amount === null ? $return->refund_total : Money::fromPoisha($amount);
            if ($money->greaterThan($return->refund_total)) {
                throw new ApiException('REFUND_EXCEEDS_RETURN', __('The refund is more than this return is worth.'), 422, [
                    'amount' => $money, 'refund_total' => $return->refund_total,
                ]);
            }
            if ($money->isZero()) {
                throw new ApiException('REFUND_EXCEEDS_RETURN', __('This return has nothing to refund. Close it instead.'), 422, [
                    'amount' => $money, 'refund_total' => $return->refund_total,
                ]);
            }

            $refund = $this->refunds->refund(new RefundRequest(
                amount: $money,
                method: $method,
                staffId: $staffId,
                orderId: $return->order_id,
                returnId: $return->id,
                reference: $reference,
                note: $note ?? $return->return_number,
            ));

            if ($refund->status === RefundStatus::Completed) {
                self::markRefunded($this->machine, $return, Actor::staff($staffId), $money);
            }

            return $return;
        }, 3);
    }

    /** received -> refunded, with ReturnRefunded after commit. Inside the caller's transaction, the return row locked. */
    public static function markRefunded(ReturnStateMachine $machine, OrderReturn $return, Actor $actor, Money $amount): void
    {
        $machine->move($return, [ReturnStatus::Received], ReturnStatus::Refunded, $actor, null, ['refunded_at' => now()]);

        ReturnRefunded::dispatch($return->id, $return->public_id, $return->return_number, $return->order_id, $return->customer_id, $return->customer_phone, $amount->poisha);
    }
}
