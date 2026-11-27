<?php

namespace App\Modules\Payments\Support;

use App\Modules\Payments\Contracts\PaymentStatistics;
use App\Modules\Payments\Contracts\PaymentStatus;
use App\Modules\Payments\Models\Payment;
use App\Platform\Money\Money;

class EloquentPaymentStatistics implements PaymentStatistics
{
    /** Statuses whose money was received. A refund is a separate subtraction, not a different status of "received". */
    private const RECEIVED = ['paid', 'partially_refunded', 'refunded'];

    public function byMethod(): array
    {
        $received = "'".implode("','", self::RECEIVED)."'";
        $rows = Payment::query()->toBase()
            ->selectRaw("method, count(*) as total, coalesce(sum(case when status in ({$received}) then amount else 0 end), 0) as paid")
            ->groupBy('method')->orderBy('method')->get();

        $out = [];
        foreach ($rows as $row) {
            $out[$row->method] = ['count' => (int) $row->total, 'paid' => Money::fromDecimal((string) $row->paid)];
        }

        return $out;
    }

    public function byStatus(): array
    {
        $rows = Payment::query()->toBase()->selectRaw('status, count(*) as total, coalesce(sum(amount), 0) as amount')->groupBy('status')->orderBy('status')->get();

        $out = [];
        foreach ($rows as $row) {
            $out[$row->status] = ['count' => (int) $row->total, 'amount' => Money::fromDecimal((string) $row->amount)];
        }

        return $out;
    }

    public function codCollection(): array
    {
        $rows = Payment::query()->toBase()->where('method', 'cod')->whereIn('status', [PaymentStatus::Pending->value, ...self::RECEIVED])
            ->selectRaw('status, coalesce(sum(amount), 0) as amount')->groupBy('status')->pluck('amount', 'status');

        $collected = Money::zero();
        foreach (self::RECEIVED as $status) {
            $collected = $collected->plus(Money::fromDecimal((string) ($rows[$status] ?? '0')));
        }

        return ['collected' => $collected, 'outstanding' => Money::fromDecimal((string) ($rows[PaymentStatus::Pending->value] ?? '0'))];
    }
}
