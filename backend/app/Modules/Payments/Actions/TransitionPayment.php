<?php

namespace App\Modules\Payments\Actions;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Payments\Contracts\PaymentStatus;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Support\PaymentTransitions;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/** The payment state machine: map check, compare-and-set update, history and audit rows, one transaction. */
class TransitionPayment
{
    public function __construct(private OrderHistory $history) {}

    public function handle(string $paymentPublicId, PaymentStatus $to, Actor $actor, ?string $note = null): PaymentStatus
    {
        return DB::transaction(function () use ($paymentPublicId, $to, $actor, $note) {
            $payment = Payment::query()->where('public_id', $paymentPublicId)->first(['id', 'public_id', 'order_id', 'status']);
            if ($payment === null) {
                throw new ApiException('NOT_FOUND', __('Payment not found.'), 404);
            }

            $from = $payment->status;
            if (! PaymentTransitions::allows($from, $to)) {
                throw $this->illegal($from, $to);
            }

            $changes = ['status' => $to->value, 'updated_at' => now()];
            if ($to === PaymentStatus::Paid) {
                $changes['paid_at'] = now();
            }

            $affected = DB::table('payments')->where('id', $payment->id)->where('status', $from->value)->update($changes);
            if ($affected !== 1) {
                throw $this->illegal(Payment::query()->whereKey($payment->id)->value('status'), $to);
            }

            $this->history->record($payment->order_id, OrderHistory::MACHINE_PAYMENT, $from->value, $to->value, $actor, $note);
            Audit::record('payment.status_changed', $payment, ['status' => $from->value], ['status' => $to->value, 'note' => $note]);

            return $to;
        });
    }

    private function illegal(PaymentStatus $from, PaymentStatus $to): ApiException
    {
        return new ApiException('INVALID_STATUS_TRANSITION', __('A payment cannot move from :from to :to.', ['from' => $from->value, 'to' => $to->value]), 409, [
            'from' => $from->value, 'to' => $to->value,
        ]);
    }
}
