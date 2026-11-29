<?php

namespace App\Modules\Orders\Queries;

use App\Modules\Orders\Contracts\OrderReports;
use App\Modules\Orders\Contracts\OrderStatus;
use DateTimeInterface;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/** RPT-02..04: the aggregate queries behind the reports, straight SQL over the orders tables (see the contract). */
class OrderReportQueries implements OrderReports
{
    private const CANCELLED = 'cancelled';

    public function salesSeries(DateTimeInterface $from, DateTimeInterface $to, string $offset, string $group): array
    {
        $bucket = $this->bucketSql($group, $offset);

        return DB::table('orders')
            ->where('placed_at', '>=', $from)->where('placed_at', '<', $to)
            ->selectRaw("{$bucket} as bucket, "
                .'coalesce(sum(status <> ?), 0) as orders, coalesce(sum(status = ?), 0) as cancelled, '
                .'coalesce(sum(case when status <> ? then subtotal end), 0) as gross, '
                .'coalesce(sum(case when status <> ? then discount_total end), 0) as discounts, '
                .'coalesce(sum(case when status <> ? then delivery_charge end), 0) as delivery, '
                .'coalesce(sum(case when status <> ? then tax_total end), 0) as tax, '
                .'coalesce(sum(case when status <> ? then grand_total end), 0) as total',
                array_fill(0, 7, self::CANCELLED))
            ->groupByRaw($bucket)->orderBy('bucket')->get()
            ->map(fn ($r) => [
                'bucket' => (string) $r->bucket, 'orders' => (int) $r->orders, 'cancelled' => (int) $r->cancelled,
                'gross' => (string) $r->gross, 'discounts' => (string) $r->discounts, 'delivery' => (string) $r->delivery,
                'tax' => (string) $r->tax, 'total' => (string) $r->total,
            ])->all();
    }

    public function productSales(DateTimeInterface $from, DateTimeInterface $to, string $group, ?array $productIds, string $sort, int $limit): array
    {
        $query = $this->soldItems($from, $to, $group)
            ->when($productIds !== null, fn (Builder $q) => $q->whereIn('order_items.product_id', $productIds));

        $order = match ($sort) {
            'units' => 'units desc',
            'margin' => '(revenue - cost) desc',
            default => 'revenue desc',
        };

        return $query->orderByRaw($order.', product_id')->limit($limit)->get()
            ->map(fn ($r) => $this->itemRow($r, $group))->all();
    }

    public function soldProductIds(DateTimeInterface $from, DateTimeInterface $to): array
    {
        return $this->placedBetween(DB::table('order_items')->join('orders', 'orders.id', '=', 'order_items.order_id'), $from, $to)
            ->distinct()->pluck('order_items.product_id')->map(fn ($id) => (int) $id)->all();
    }

    public function salesByProduct(DateTimeInterface $from, DateTimeInterface $to): array
    {
        return $this->soldItems($from, $to, 'product')->orderBy('product_id')->get()
            ->map(fn ($r) => $this->itemRow($r, 'product'))->all();
    }

    public function customerSummary(DateTimeInterface $from, DateTimeInterface $to): array
    {
        $orders = $this->booked($from, $to)->selectRaw('count(*) as orders, coalesce(sum(customer_id is null), 0) as guests')->first();

        $perPhone = $this->booked($from, $to)->select('customer_phone')->selectSub($this->firstOrderSql(), 'first_at')->groupBy('customer_phone');
        $people = DB::query()->fromSub($perPhone, 't')
            ->selectRaw('count(*) as customers, coalesce(sum(first_at >= ?), 0) as new_customers', [$from])->first();

        $customers = (int) $people->customers;
        $new = (int) $people->new_customers;

        return [
            'orders' => (int) $orders->orders, 'guest_orders' => (int) $orders->guests,
            'customers' => $customers, 'new_customers' => $new, 'returning_customers' => $customers - $new,
        ];
    }

    public function topCustomers(DateTimeInterface $from, DateTimeInterface $to, int $limit): array
    {
        return $this->customerQuery($from, $to)->orderByRaw('sum(grand_total) desc')->orderBy('customer_phone')->limit($limit)->get()
            ->map(fn ($r) => $this->customerRow($r))->all();
    }

    public function customerRows(DateTimeInterface $from, DateTimeInterface $to, ?string $afterPhone, int $limit): array
    {
        return $this->customerQuery($from, $to)->when($afterPhone !== null, fn ($q) => $q->where('customer_phone', '>', $afterPhone))
            ->orderBy('customer_phone')->limit($limit)->get()->map(fn ($r) => $this->customerRow($r))->all();
    }

    public function breakdown(DateTimeInterface $from, DateTimeInterface $to): array
    {
        $placed = fn () => DB::table('orders')->where('placed_at', '>=', $from)->where('placed_at', '<', $to);
        $revenue = 'coalesce(sum(case when status <> ? then grand_total end), 0)';

        $byStatus = array_fill_keys(array_map(fn (OrderStatus $s) => $s->value, OrderStatus::cases()), 0);
        foreach ($placed()->selectRaw('status, count(*) as n')->groupBy('status')->get() as $r) {
            $byStatus[$r->status] = (int) $r->n;
        }

        $dimension = fn (string $column) => $placed()
            ->selectRaw("{$column} as k, count(*) as orders, {$revenue} as revenue", [self::CANCELLED])
            ->groupBy($column)->orderByRaw('count(*) desc')->orderBy($column)->get();

        $districts = DB::table('orders')->join('order_addresses', 'order_addresses.order_id', '=', 'orders.id')
            ->where('placed_at', '>=', $from)->where('placed_at', '<', $to)
            ->selectRaw("order_addresses.district_id, max(district_name_en) as name_en, max(district_name_bn) as name_bn, count(*) as orders, {$revenue} as revenue", [self::CANCELLED])
            ->groupBy('order_addresses.district_id')->orderByRaw('count(*) desc')->orderBy('order_addresses.district_id')->get();

        $reasons = DB::table('orders')->where('status', self::CANCELLED)->where('cancelled_at', '>=', $from)->where('cancelled_at', '<', $to)
            ->selectRaw("coalesce(cancel_reason, '') as reason, count(*) as n")
            ->groupBy('reason')->orderByRaw('count(*) desc')->orderBy('reason')->limit(20)->get();

        return [
            'by_status' => $byStatus,
            'by_payment_method' => $dimension('payment_method')->map(fn ($r) => ['method' => $r->k, 'orders' => (int) $r->orders, 'revenue' => (string) $r->revenue])->all(),
            'by_zone' => $dimension('delivery_zone_code')->map(fn ($r) => ['code' => $r->k, 'orders' => (int) $r->orders, 'revenue' => (string) $r->revenue])->all(),
            'by_district' => $districts->map(fn ($r) => [
                'district_id' => (int) $r->district_id, 'name_en' => $r->name_en, 'name_bn' => $r->name_bn,
                'orders' => (int) $r->orders, 'revenue' => (string) $r->revenue,
            ])->all(),
            'cancellation_reasons' => $reasons->map(fn ($r) => ['reason' => $r->reason, 'count' => (int) $r->n])->all(),
            'timings' => [
                'confirmed' => $this->timing($placed()->whereNotNull('confirmed_at')->where('status', '<>', self::CANCELLED), 'confirmed_at'),
                'dispatched' => $this->historyTiming($from, $to, 'picked_up'),
                'delivered' => $this->historyTiming($from, $to, 'delivered'),
            ],
        ];
    }

    public function orderRows(DateTimeInterface $from, DateTimeInterface $to, int $afterId, int $limit): array
    {
        return DB::table('orders')->leftJoin('order_addresses', 'order_addresses.order_id', '=', 'orders.id')
            ->where('orders.placed_at', '>=', $from)->where('orders.placed_at', '<', $to)->where('orders.id', '>', $afterId)
            ->orderBy('orders.id')->limit($limit)
            ->get(['orders.id', 'order_number', 'placed_at', 'status', 'customer_name', 'customer_phone', 'customer_email', 'customer_id', 'payment_method',
                'delivery_zone_code', 'division_name_en', 'district_name_en', 'upazila_name_en', 'address_line', 'subtotal', 'discount_total',
                'delivery_charge', 'tax_total', 'grand_total', 'coupon_code'])
            ->map(fn ($r) => [
                'id' => (int) $r->id, 'order_number' => $r->order_number, 'placed_at' => (string) $r->placed_at, 'status' => $r->status,
                'customer_name' => $r->customer_name, 'customer_phone' => $r->customer_phone, 'customer_email' => $r->customer_email,
                'is_guest' => $r->customer_id === null, 'payment_method' => $r->payment_method, 'zone' => $r->delivery_zone_code,
                'division' => $r->division_name_en, 'district' => $r->district_name_en, 'upazila' => $r->upazila_name_en, 'address_line' => $r->address_line,
                'subtotal' => (string) $r->subtotal, 'discount' => (string) $r->discount_total, 'delivery' => (string) $r->delivery_charge,
                'tax' => (string) $r->tax_total, 'total' => (string) $r->grand_total, 'coupon' => $r->coupon_code,
            ])->all();
    }

    public function zonesOf(array $orderIds): array
    {
        if ($orderIds === []) {
            return [];
        }

        return DB::table('orders')->whereIn('id', $orderIds)->pluck('delivery_zone_code', 'id')->all();
    }

    public function lastSoldAt(array $variantIds): array
    {
        if ($variantIds === []) {
            return [];
        }

        return DB::table('order_items')->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.status', '<>', self::CANCELLED)->whereIn('order_items.variant_id', $variantIds)
            ->selectRaw('order_items.variant_id, max(orders.placed_at) as last_at')->groupBy('order_items.variant_id')
            ->pluck('last_at', 'variant_id')->map(fn ($v) => (string) $v)->all();
    }

    /** The UTC offset is interpolated, so it must look like one. */
    private function bucketSql(string $group, string $offset): string
    {
        if (! preg_match('/^[+-]\d{2}:\d{2}$/', $offset)) {
            throw new InvalidArgumentException("Not a UTC offset: [{$offset}]");
        }
        $local = "CONVERT_TZ(placed_at, '+00:00', '{$offset}')";

        return match ($group) {
            'day' => "DATE({$local})",
            'week' => "DATE_SUB(DATE({$local}), INTERVAL WEEKDAY({$local}) DAY)",
            'month' => "DATE_FORMAT({$local}, '%Y-%m-01')",
            default => throw new InvalidArgumentException("Unknown grouping [{$group}]"),
        };
    }

    private function booked(DateTimeInterface $from, DateTimeInterface $to): Builder
    {
        return $this->placedBetween(DB::table('orders'), $from, $to);
    }

    private function placedBetween(Builder $query, DateTimeInterface $from, DateTimeInterface $to): Builder
    {
        return $query->where('orders.status', '<>', self::CANCELLED)->where('orders.placed_at', '>=', $from)->where('orders.placed_at', '<', $to);
    }

    private function soldItems(DateTimeInterface $from, DateTimeInterface $to, string $group): Builder
    {
        $query = $this->placedBetween(DB::table('order_items')->join('orders', 'orders.id', '=', 'order_items.order_id'), $from, $to)
            ->selectRaw('order_items.product_id, max(order_items.name_en) as name_en, max(order_items.name_bn) as name_bn, '
                .'sum(order_items.quantity) as units, sum(order_items.line_total - order_items.discount_amount) as revenue, '
                .'coalesce(sum(case when order_items.purchase_cost is not null then order_items.purchase_cost * order_items.quantity end), 0) as cost, '
                .'coalesce(sum(case when order_items.purchase_cost is null then order_items.quantity end), 0) as units_without_cost')
            ->groupBy('order_items.product_id');

        if ($group === 'variant') {
            $query->selectRaw('order_items.variant_id, max(order_items.sku) as sku, max(order_items.variant_label_en) as variant_label_en, max(order_items.variant_label_bn) as variant_label_bn')
                ->groupBy('order_items.variant_id');
        }

        return $query;
    }

    /** @return array<string, mixed> */
    private function itemRow(object $r, string $group): array
    {
        return [
            'product_id' => (int) $r->product_id, 'variant_id' => $group === 'variant' ? (int) $r->variant_id : null,
            'sku' => $group === 'variant' ? $r->sku : null, 'name_en' => $r->name_en, 'name_bn' => $r->name_bn,
            'variant_label_en' => $group === 'variant' ? $r->variant_label_en : null, 'variant_label_bn' => $group === 'variant' ? $r->variant_label_bn : null,
            'units' => (int) $r->units, 'revenue' => (string) $r->revenue, 'cost' => (string) $r->cost, 'units_without_cost' => (int) $r->units_without_cost,
        ];
    }

    private function firstOrderSql(): Builder
    {
        return DB::table('orders as first_orders')->selectRaw('min(first_orders.placed_at)')
            ->whereColumn('first_orders.customer_phone', 'orders.customer_phone')->where('first_orders.status', '<>', self::CANCELLED);
    }

    private function customerQuery(DateTimeInterface $from, DateTimeInterface $to): Builder
    {
        return $this->booked($from, $to)
            ->selectRaw('customer_phone, max(customer_name) as name, max(customer_id) as customer_id, count(*) as orders, sum(grand_total) as spend, max(placed_at) as last_at')
            ->selectSub($this->firstOrderSql(), 'first_at')->groupBy('customer_phone');
    }

    /** @return array<string, mixed> */
    private function customerRow(object $r): array
    {
        return [
            'phone' => $r->customer_phone, 'name' => $r->name, 'is_guest' => $r->customer_id === null, 'orders' => (int) $r->orders,
            'spend' => (string) $r->spend, 'first_order_at' => (string) $r->first_at, 'last_order_at' => (string) $r->last_at,
        ];
    }

    /** @return array{average_minutes: int|null, orders: int} */
    private function timing(Builder $query, string $column): array
    {
        $row = $query->selectRaw("count(*) as n, avg(timestampdiff(second, placed_at, {$column})) as seconds")->first();

        return ['average_minutes' => $row->seconds === null ? null : intdiv((int) round((float) $row->seconds), 60), 'orders' => (int) $row->n];
    }

    /** From placed to the first time a shipment of the order reached `$shipmentStatus` (order status history). */
    private function historyTiming(DateTimeInterface $from, DateTimeInterface $to, string $shipmentStatus): array
    {
        $first = DB::table('order_status_history')->where('machine', 'shipment')->where('to_status', $shipmentStatus)
            ->selectRaw('order_id, min(created_at) as at')->groupBy('order_id');

        $query = DB::table('orders')->joinSub($first, 'h', 'h.order_id', '=', 'orders.id')
            ->where('orders.status', '<>', self::CANCELLED)->where('orders.placed_at', '>=', $from)->where('orders.placed_at', '<', $to);

        return $this->timing($query, 'h.at');
    }
}
