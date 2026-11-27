<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Orders\Contracts\PhoneBlocklist;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderRiskCheck;
use App\Modules\Orders\Support\RiskReason;
use App\Platform\Audit\Audit;
use App\Platform\Money\Money;
use App\Platform\Settings\Settings;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/**
 * ORD-07 (reduced scope). The risk decision of a COD order, recorded once when it is placed: `review` when the
 * customer's or delivery contact's phone is on the blocklist (a number blocked after the order, since place-order
 * itself refuses blocked phones) or the total is above the `cod_review_threshold` setting; `clear` otherwise.
 * Online-payment orders are not checked. Idempotent: a second run for the same order changes nothing.
 */
class RecordOrderRisk
{
    public function __construct(private PhoneBlocklist $blocklist) {}

    public function handle(int $orderId): ?OrderRiskCheck
    {
        $order = Order::query()->with('address:id,order_id,phone')->find($orderId, ['id', 'customer_phone', 'payment_method', 'grand_total']);
        if ($order === null || $order->payment_method !== 'cod') {
            return null;
        }
        if (OrderRiskCheck::query()->where('order_id', $order->id)->exists()) {
            return OrderRiskCheck::query()->where('order_id', $order->id)->first();
        }

        $threshold = Settings::get('cod_review_threshold');
        $reasons = [];
        if ($this->blocklist->blocksAny($order->customer_phone, (string) $order->address?->phone)) {
            $reasons[] = RiskReason::PhoneBlocklisted->value;
        }
        if ($order->grand_total->greaterThan($threshold)) {
            $reasons[] = RiskReason::CodValueOverThreshold->value;
        }

        try {
            return DB::transaction(function () use ($order, $reasons, $threshold) {
                $check = OrderRiskCheck::create([
                    'order_id' => $order->id,
                    'decision' => $reasons === [] ? OrderRiskCheck::CLEAR : OrderRiskCheck::REVIEW,
                    'reasons' => $reasons,
                    'order_total' => $order->grand_total,
                    'review_threshold' => Money::fromPoisha($threshold->poisha),
                ]);

                if ($reasons !== []) {
                    Audit::record('order.risk_flagged', $order, null, ['reasons' => $reasons, 'order_total' => $order->grand_total->poisha, 'review_threshold' => $threshold->poisha]);
                }

                return $check;
            });
        } catch (UniqueConstraintViolationException) {
            return OrderRiskCheck::query()->where('order_id', $order->id)->first();   // a concurrent run won
        }
    }
}
