<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\CustomerOrderRow;
use App\Modules\Orders\Contracts\CustomerOrders;
use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Orders\Models\Order;
use App\Platform\Money\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;

class EloquentCustomerOrders implements CustomerOrders
{
    public function page(int $customerId, int $perPage): LengthAwarePaginator
    {
        return Order::query()->where('customer_id', $customerId)
            ->orderByDesc('placed_at')->orderByDesc('id')
            ->paginate($perPage, ['id', 'public_id', 'order_number', 'status', 'payment_method', 'grand_total', 'placed_at'])
            ->through(fn (Order $o) => new CustomerOrderRow($o->public_id, $o->order_number, $o->status, $o->payment_method, $o->grand_total, $o->placed_at));
    }

    public function summary(int $customerId): array
    {
        $cancelled = OrderStatus::Cancelled->value;
        $row = Order::query()->toBase()->where('customer_id', $customerId)
            ->selectRaw('count(*) as orders, coalesce(sum(status = ?), 0) as cancelled, '
                .'coalesce(sum(case when status != ? then grand_total else 0 end), 0) as spent, max(placed_at) as last_order_at', [$cancelled, $cancelled])
            ->first();

        return [
            'orders' => (int) $row->orders,
            'cancelled' => (int) $row->cancelled,
            'spent' => Money::fromDecimal((string) $row->spent),
            'last_order_at' => $row->last_order_at === null ? null : Carbon::parse($row->last_order_at, 'UTC'),
        ];
    }

    public function summaries(array $customerIds): array
    {
        $out = [];
        foreach ($customerIds as $id) {
            $out[$id] = ['orders' => 0, 'cancelled' => 0, 'spent' => Money::zero(), 'last_order_at' => null];
        }
        if ($customerIds === []) {
            return $out;
        }

        $cancelled = OrderStatus::Cancelled->value;
        $rows = Order::query()->toBase()->whereIn('customer_id', $customerIds)->groupBy('customer_id')
            ->selectRaw('customer_id, count(*) as orders, coalesce(sum(status = ?), 0) as cancelled, '
                .'coalesce(sum(case when status != ? then grand_total else 0 end), 0) as spent, max(placed_at) as last_order_at', [$cancelled, $cancelled])
            ->get();
        foreach ($rows as $row) {
            $out[(int) $row->customer_id] = [
                'orders' => (int) $row->orders,
                'cancelled' => (int) $row->cancelled,
                'spent' => Money::fromDecimal((string) $row->spent),
                'last_order_at' => $row->last_order_at === null ? null : Carbon::parse($row->last_order_at, 'UTC'),
            ];
        }

        return $out;
    }
}
