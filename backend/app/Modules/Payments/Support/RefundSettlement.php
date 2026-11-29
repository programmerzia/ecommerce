<?php

namespace App\Modules\Payments\Support;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Payments\Actions\TransitionPayment;
use App\Modules\Payments\Contracts\PaymentStatus;
use App\Modules\Payments\Contracts\RefundStatus;
use App\Modules\Payments\Contracts\RefundView;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\Refund;
use App\Platform\Money\Money;

/**
 * Moves a payment to `partially_refunded` or `refunded` from its completed refunds (inside the caller's
 * transaction, after the refund row is written). The payment row is already locked by the caller's counter update.
 */
class RefundSettlement
{
    public function __construct(private TransitionPayment $transitions) {}

    public function settle(int $paymentId, ?int $staffId, ?string $note = null): void
    {
        $payment = Payment::query()->whereKey($paymentId)->lockForUpdate()->first(['id', 'public_id', 'status', 'amount']);
        $completed = Money::fromDecimal((string) Refund::query()->where('payment_id', $paymentId)
            ->where('status', RefundStatus::Completed->value)->sum('amount'));

        $to = match (true) {
            $completed->greaterThanOrEqual($payment->amount) => PaymentStatus::Refunded,
            $payment->status === PaymentStatus::Paid && ! $completed->isZero() => PaymentStatus::PartiallyRefunded,
            default => null,
        };

        if ($to !== null && $to !== $payment->status) {
            $actor = $staffId === null ? Actor::system() : Actor::staff($staffId);
            $this->transitions->handle($payment->public_id, $to, $actor, $note);
        }
    }

    public static function view(Refund $refund, Payment $payment): RefundView
    {
        return new RefundView(
            id: $refund->id,
            publicId: $refund->public_id,
            paymentPublicId: $payment->public_id,
            orderId: $payment->order_id,
            returnId: $refund->return_id,
            amount: $refund->amount,
            method: $refund->method,
            status: $refund->status,
            reference: $refund->reference,
            note: $refund->reason,
            staffId: $refund->requested_by,
            completedAt: $refund->completed_at,
            createdAt: $refund->created_at,
        );
    }
}
