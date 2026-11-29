<?php

namespace App\Modules\Payments\Support;

use App\Modules\Payments\Actions\CreateRefund;
use App\Modules\Payments\Contracts\PaymentRefunds;
use App\Modules\Payments\Contracts\RefundRequest;
use App\Modules\Payments\Contracts\RefundView;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\Refund;

/** PaymentRefunds: see the contract. */
class EloquentPaymentRefunds implements PaymentRefunds
{
    public function __construct(private CreateRefund $create) {}

    public function refund(RefundRequest $request): RefundView
    {
        return $this->create->handle($request);
    }

    public function forOrders(array $orderIds): array
    {
        if ($orderIds === []) {
            return [];
        }

        $payments = Payment::query()->whereIn('order_id', $orderIds)->get(['id', 'public_id', 'order_id'])->keyBy('id');
        $out = [];
        foreach ($this->refundsOf(Refund::query()->whereIn('payment_id', $payments->keys())) as $refund) {
            $payment = $payments[$refund->payment_id];
            $out[$payment->order_id][] = RefundSettlement::view($refund, $payment);
        }

        return $out;
    }

    public function forReturns(array $returnIds): array
    {
        if ($returnIds === []) {
            return [];
        }

        $refunds = $this->refundsOf(Refund::query()->whereIn('return_id', $returnIds));
        $payments = Payment::query()->whereIn('id', $refunds->pluck('payment_id')->unique())->get(['id', 'public_id', 'order_id'])->keyBy('id');
        $out = [];
        foreach ($refunds as $refund) {
            $out[$refund->return_id][] = RefundSettlement::view($refund, $payments[$refund->payment_id]);
        }

        return $out;
    }

    private function refundsOf($query)
    {
        return $query->orderBy('id')->get([
            'id', 'public_id', 'payment_id', 'return_id', 'amount', 'method', 'status', 'reference', 'reason', 'requested_by', 'completed_at', 'created_at',
        ]);
    }
}
