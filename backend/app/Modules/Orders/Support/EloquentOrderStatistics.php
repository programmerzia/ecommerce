<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\OrderStatistics;
use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderRiskCheck;
use App\Platform\Money\Money;
use DateTimeInterface;

class EloquentOrderStatistics implements OrderStatistics
{
    public function countsByStatus(): array
    {
        $counts = Order::query()->toBase()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');

        $out = [];
        foreach (OrderStatus::cases() as $status) {
            $out[$status->value] = (int) ($counts[$status->value] ?? 0);
        }

        return $out;
    }

    public function sales(?DateTimeInterface $since = null): array
    {
        $row = Order::query()->toBase()
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->when($since, fn ($q) => $q->where('placed_at', '>=', $since))
            ->selectRaw('count(*) as orders, coalesce(sum(grand_total), 0) as amount')
            ->first();

        return ['orders' => (int) $row->orders, 'amount' => Money::fromDecimal((string) $row->amount)];
    }

    public function salesBetween(DateTimeInterface $from, DateTimeInterface $to): array
    {
        $row = Order::query()->toBase()
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->where('placed_at', '>=', $from)->where('placed_at', '<', $to)
            ->selectRaw('count(*) as orders, coalesce(sum(grand_total), 0) as amount')
            ->first();

        return ['orders' => (int) $row->orders, 'amount' => Money::fromDecimal((string) $row->amount)];
    }

    public function needingReview(): int
    {
        return OrderRiskCheck::query()->needingReview()->count();
    }
}
