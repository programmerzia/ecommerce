<?php

namespace App\Modules\Payments\Actions;

use App\Modules\Payments\Contracts\PaymentStatus;
use App\Modules\Payments\Contracts\RefundRequest;
use App\Modules\Payments\Contracts\RefundStatus;
use App\Modules\Payments\Contracts\RefundView;
use App\Modules\Payments\Events\RefundCompleted;
use App\Modules\Payments\Gateways\CashOnDeliveryGateway;
use App\Modules\Payments\Jobs\SendGatewayRefund;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\Refund;
use App\Modules\Payments\Models\RefundTransaction;
use App\Modules\Payments\Support\GatewayRegistry;
use App\Modules\Payments\Support\RefundSettlement;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use App\Platform\Money\Money;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * PAY-08: records a refund against a payment. See PaymentRefunds::refund() for the contract.
 *
 *   BEGIN
 *     refunded_amount += amount WHERE collected AND refunded_amount + amount <= amount  -> PAYMENT_NOT_COLLECTED / REFUND_EXCEEDS_PAYMENT
 *     refunds row (manual: completed; gateway: pending)
 *     manual: refund_transactions row (provider `manual`), payment -> partially_refunded / refunded (history + audit)
 *     audit `refund.created`
 *   COMMIT, then RefundCompleted (manual) or the SendGatewayRefund job (gateway)
 */
class CreateRefund
{
    private const ATTEMPTS = 3;

    public function __construct(private GatewayRegistry $gateways, private RefundSettlement $settlement) {}

    public function handle(RefundRequest $r): RefundView
    {
        if (! $r->amount->greaterThan(Money::zero())) {
            throw new InvalidArgumentException('A refund amount is positive.');
        }

        return DB::transaction(function () use ($r) {
            $payment = $this->payment($r);

            $gateway = $r->method === RefundRequest::METHOD_ORIGINAL;
            if ($gateway && ($payment->provider === CashOnDeliveryGateway::PROVIDER || ! $this->gateways->hasDriver($payment->provider))) {
                throw new ApiException('REFUND_METHOD_UNAVAILABLE', __('This payment cannot be refunded through its gateway. Record a manual refund instead.'), 422, [
                    'method' => $r->method, 'provider' => $payment->provider,
                ]);
            }

            // The counter: one conditional statement, so two refunds can never together pass the collected amount.
            $affected = DB::update(
                'UPDATE payments SET refunded_amount = refunded_amount + ?, updated_at = ?
                 WHERE id = ? AND status IN (?, ?) AND refunded_amount + ? <= amount',
                [$r->amount->toDecimal(), now(), $payment->id, PaymentStatus::Paid->value, PaymentStatus::PartiallyRefunded->value, $r->amount->toDecimal()],
            );
            if ($affected !== 1) {
                throw $this->refused($payment->id, $r->amount);
            }

            $refund = Refund::query()->create([
                'payment_id' => $payment->id,
                'return_id' => $r->returnId,
                'amount' => $r->amount,
                'method' => $r->method,
                'status' => $gateway ? RefundStatus::Pending : RefundStatus::Completed,
                'reference' => $r->reference,
                'reason' => $r->note,
                'requested_by' => $r->staffId,
                'approved_by' => $r->staffId,
                'completed_at' => $gateway ? null : now(),
            ]);

            if (! $gateway) {
                RefundTransaction::query()->create([
                    'refund_id' => $refund->id,
                    'provider' => RefundTransaction::MANUAL,
                    'amount' => $r->amount,
                    'status' => RefundStatus::Completed->value,
                    'request_payload' => ['method' => $r->method, 'reference' => $r->reference],
                ]);
                $this->settlement->settle($payment->id, $r->staffId, __('Refund :id recorded (:method)', ['id' => $refund->public_id, 'method' => $r->method]));
            }

            Audit::record('refund.created', $refund, null, [
                'payment_id' => $payment->id, 'order_id' => $payment->order_id, 'return_id' => $r->returnId,
                'amount' => $r->amount->poisha, 'method' => $r->method, 'status' => $refund->status->value, 'reference' => $r->reference,
            ]);

            if ($gateway) {
                SendGatewayRefund::dispatch($refund->id)->afterCommit();
            } else {
                RefundCompleted::dispatch($refund->id, $refund->public_id, $payment->order_id, $r->returnId, $r->amount->poisha, $r->staffId);
            }

            return RefundSettlement::view($refund, $payment);
        }, self::ATTEMPTS);
    }

    private function payment(RefundRequest $r): Payment
    {
        $query = Payment::query();
        if ($r->paymentPublicId !== null) {
            $query->where('public_id', $r->paymentPublicId);
        } elseif ($r->orderId !== null) {
            $query->where('order_id', $r->orderId)->orderByDesc('id');
        } else {
            throw new InvalidArgumentException('A refund names its payment or its order.');
        }

        return $query->first(['id', 'public_id', 'order_id', 'method', 'provider', 'amount', 'status', 'refunded_amount'])
            ?? throw new ApiException('NOT_FOUND', __('Payment not found.'), 404);
    }

    private function refused(int $paymentId, Money $amount): ApiException
    {
        $p = Payment::query()->whereKey($paymentId)->first(['id', 'status', 'amount', 'refunded_amount']);

        if (! in_array($p->status, [PaymentStatus::Paid, PaymentStatus::PartiallyRefunded], true)) {
            return new ApiException('PAYMENT_NOT_COLLECTED', __('This payment was never collected, so there is nothing to refund.'), 409, [
                'status' => $p->status->value,
            ]);
        }

        return new ApiException('REFUND_EXCEEDS_PAYMENT', __('The refund is more than what is left to refund on this payment.'), 422, [
            'amount' => $amount,
            'paid' => $p->amount,
            'refunded' => $p->refunded_amount,
            'refundable' => $p->amount->minus($p->refunded_amount),
        ]);
    }
}
