<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderNote;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/** ORD-06: an internal staff note. Never shown to the customer. Audited. */
class AddOrderNote
{
    public function handle(string $orderPublicId, int $staffId, string $body): OrderNote
    {
        return DB::transaction(function () use ($orderPublicId, $staffId, $body) {
            $order = Order::query()->where('public_id', $orderPublicId)->first(['id', 'public_id']);
            if ($order === null) {
                throw new ApiException('NOT_FOUND', __('Order not found.'), 404);
            }

            $note = OrderNote::query()->create(['order_id' => $order->id, 'staff_id' => $staffId, 'body' => trim($body)]);
            Audit::record('order.note_added', $order, null, ['note_id' => $note->id]);

            return $note;
        });
    }
}
