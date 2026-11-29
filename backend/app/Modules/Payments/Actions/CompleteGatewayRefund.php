<?php

namespace App\Modules\Payments\Actions;

use App\Modules\Payments\Contracts\GatewayRefundRequest;
use App\Modules\Payments\Contracts\GatewayRefundResult;
use App\Modules\Payments\Contracts\RefundStatus;
use App\Modules\Payments\Events\RefundCompleted;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\Refund;
use App\Modules\Payments\Models\RefundTransaction;
use App\Modules\Payments\Support\RefundSettlement;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

/**
 * Records a provider's answer to a gateway refund: `pending -> completed` (payment status settled, RefundCompleted)
 * or `pending -> failed` (the amount is given back to the payment's refundable balance). Compare-and-set on the
 * refund status, so a replayed answer changes nothing. A `processing` answer only logs the call.
 */
class CompleteGatewayRefund
{
    public function __construct(private RefundSettlement $settlement) {}

    public function handle(int $refundId, string $provider, GatewayRefundRequest $request, GatewayRefundResult $result): void
    {
        DB::transaction(function () use ($refundId, $provider, $request, $result) {
            $refund = Refund::query()->whereKey($refundId)->first(['id', 'public_id', 'payment_id', 'return_id', 'amount', 'status', 'requested_by']);

            RefundTransaction::query()->create([
                'refund_id' => $refund->id,
                'provider' => $provider,
                'provider_refund_id' => $result->providerRefundId,
                'amount' => $refund->amount,
                'status' => $result->status,
                'request_payload' => ['refund_id' => $request->refundPublicId, 'provider_reference' => $request->providerReference, 'amount' => $request->amount->poisha],
                'response_payload' => $result->responsePayload,
            ]);

            $to = match ($result->status) {
                RefundStatus::Completed->value => RefundStatus::Completed,
                RefundStatus::Failed->value => RefundStatus::Failed,
                default => null,
            };
            if ($to === null) {
                return;
            }

            $affected = DB::table('refunds')->where('id', $refund->id)->where('status', RefundStatus::Pending->value)
                ->update(['status' => $to->value, 'completed_at' => $to === RefundStatus::Completed ? now() : null, 'updated_at' => now()]);
            if ($affected !== 1) {
                return;
            }

            $payment = Payment::query()->whereKey($refund->payment_id)->first(['id', 'order_id']);
            if ($to === RefundStatus::Failed) {
                DB::update('UPDATE payments SET refunded_amount = refunded_amount - ?, updated_at = ? WHERE id = ? AND refunded_amount >= ?',
                    [$refund->amount->toDecimal(), now(), $payment->id, $refund->amount->toDecimal()]);
            } else {
                $this->settlement->settle($payment->id, $refund->requested_by, __('Refund :id confirmed by the gateway', ['id' => $refund->public_id]));
                RefundCompleted::dispatch($refund->id, $refund->public_id, $payment->order_id, $refund->return_id, $refund->amount->poisha, $refund->requested_by);
            }

            Audit::record('refund.'.$to->value, $refund, ['status' => RefundStatus::Pending->value], ['status' => $to->value, 'provider_refund_id' => $result->providerRefundId]);
        }, 3);
    }
}
