<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\OrderDirectory;
use App\Modules\Orders\Contracts\OrderReference;
use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Orders\Models\Order;

class EloquentOrderDirectory implements OrderDirectory
{
    public function idsMatching(string $term, int $limit = 1000): array
    {
        $term = trim($term);
        $like = addcslashes($term, '%_\\');
        $digits = preg_replace('/\D+/', '', $term);

        return Order::query()->toBase()
            ->where(function ($q) use ($like, $digits) {
                $q->where('order_number', 'like', strtoupper($like).'%')->orWhere('customer_name', 'like', '%'.$like.'%');
                if (strlen($digits) >= 4) {
                    $q->orWhere('customer_phone', 'like', '%'.ltrim($digits, '0').'%');
                }
            })
            ->limit($limit)->pluck('id')->map(fn ($id) => (int) $id)->all();
    }

    public function idsInZone(string $zoneCode): array
    {
        return Order::query()->toBase()->where('delivery_zone_code', $zoneCode)->pluck('id')->map(fn ($id) => (int) $id)->all();
    }

    public function references(array $orderIds): array
    {
        if ($orderIds === []) {
            return [];
        }

        $out = [];
        foreach (Order::query()->whereIn('id', $orderIds)->get(['id', 'public_id', 'order_number', 'status', 'customer_name', 'customer_phone', 'delivery_zone_code', 'grand_total']) as $o) {
            $out[$o->id] = new OrderReference($o->id, $o->public_id, $o->order_number, $o->status instanceof OrderStatus ? $o->status : OrderStatus::from($o->status), $o->customer_name, $o->customer_phone, $o->delivery_zone_code, $o->grand_total);
        }

        return $out;
    }
}
