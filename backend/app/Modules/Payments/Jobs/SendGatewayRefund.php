<?php

namespace App\Modules\Payments\Jobs;

use App\Modules\Payments\Actions\CompleteGatewayRefund;
use App\Modules\Payments\Contracts\GatewayRefundRequest;
use App\Modules\Payments\Contracts\GatewayRefundResult;
use App\Modules\Payments\Contracts\PaymentStatus;
use App\Modules\Payments\Contracts\RefundStatus;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\PaymentAttempt;
use App\Modules\Payments\Models\Refund;
use App\Modules\Payments\Support\GatewayRegistry;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Throwable;

/**
 * PAY-08 gateway path: asks the payment's provider to refund a `pending` refund (an HTTP call, so never inside a
 * transaction; dispatched after the refund commits), then records the answer through CompleteGatewayRefund.
 * A refund that is no longer pending (a retried job) is left alone.
 */
class SendGatewayRefund implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 1;

    public function __construct(public int $refundId) {}

    public function handle(GatewayRegistry $gateways, CompleteGatewayRefund $complete): void
    {
        $refund = Refund::query()->whereKey($this->refundId)->first(['id', 'public_id', 'payment_id', 'amount', 'status', 'reason']);
        if ($refund === null || $refund->status !== RefundStatus::Pending) {
            return;
        }

        $payment = Payment::query()->whereKey($refund->payment_id)->first(['id', 'provider']);
        $attempt = PaymentAttempt::query()->where('payment_id', $payment->id)->where('status', PaymentStatus::Paid->value)
            ->orderByDesc('id')->first(['provider_reference', 'provider_transaction_id']);

        $request = new GatewayRefundRequest(
            refundPublicId: $refund->public_id,
            providerReference: (string) $attempt?->provider_reference,
            providerTransactionId: $attempt?->provider_transaction_id,
            amount: $refund->amount,
            reason: $refund->reason,
        );

        try {
            $result = $gateways->driver($payment->provider)->refund($request);
        } catch (Throwable $e) {
            report($e);
            $result = new GatewayRefundResult(RefundStatus::Failed->value, null, ['error' => mb_substr($e->getMessage(), 0, 500)]);
        }

        $complete->handle($refund->id, $payment->provider, $request, $result);
    }
}
