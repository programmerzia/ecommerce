<?php

namespace App\Modules\Orders\Listeners;

use App\Modules\Identity\Events\CustomerVerified;
use App\Modules\Orders\Models\Order;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * ORD-09: after a customer proves their phone with an OTP, the guest orders placed with that phone become theirs.
 * One conditional UPDATE (`customer_id IS NULL`), so it is idempotent and never takes an order from another
 * customer. Runs after the sign-in has committed; a failure here is reported but never fails the sign-in
 * (the orders attach at the next sign-in).
 */
class AttachGuestOrders
{
    public function handle(CustomerVerified $event): void
    {
        try {
            DB::transaction(function () use ($event) {
                $ids = Order::query()->whereNull('customer_id')->where('customer_phone', $event->phone)->pluck('id');
                if ($ids->isEmpty()) {
                    return;
                }

                $linked = Order::query()->whereIn('id', $ids)->whereNull('customer_id')
                    ->update(['customer_id' => $event->customerId, 'updated_at' => now()]);

                if ($linked > 0) {
                    Audit::record('orders.guest_orders_attached', null, null, ['customer_id' => $event->customerId, 'count' => $linked, 'order_ids' => $ids->all()]);
                }
            });
        } catch (Throwable $e) {
            report($e);
        }
    }
}
