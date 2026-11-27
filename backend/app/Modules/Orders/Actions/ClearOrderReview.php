<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderRiskCheck;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/**
 * Staff mark a flagged order as reviewed (ORD-07). Confirming the order does the same (StaffAdvanceOrder), because
 * confirming is the review decision. Clearing does not change the order's status.
 */
class ClearOrderReview
{
    /** @throws ApiException NOT_FOUND; RISK_REVIEW_NOT_PENDING (409) when nothing is waiting for review */
    public function handle(string $orderPublicId, int $staffId, ?string $note = null, bool $viaConfirmation = false): OrderRiskCheck
    {
        return DB::transaction(function () use ($orderPublicId, $staffId, $note, $viaConfirmation) {
            $order = Order::query()->where('public_id', $orderPublicId)->first(['id', 'public_id']);
            if ($order === null) {
                throw new ApiException('NOT_FOUND', __('Order not found.'), 404);
            }

            $check = OrderRiskCheck::query()->where('order_id', $order->id)->lockForUpdate()->first();
            if ($check === null || $check->decision !== OrderRiskCheck::REVIEW || $check->reviewed_at !== null) {
                throw new ApiException('RISK_REVIEW_NOT_PENDING', __('This order has no risk review waiting.'), 409);
            }

            $check->forceFill(['reviewed_by' => $staffId, 'reviewed_at' => now(), 'review_note' => $note])->save();
            Audit::record('order.risk_cleared', $order, ['decision' => 'review'], ['reviewed_by' => $staffId, 'note' => $note, 'via_confirmation' => $viaConfirmation]);

            return $check;
        });
    }

    /** Clears a pending review if there is one; does nothing otherwise. Used when staff confirm the order. */
    public function clearIfPending(string $orderPublicId, int $staffId): void
    {
        try {
            $this->handle($orderPublicId, $staffId, __('Cleared by confirming the order'), true);
        } catch (ApiException $e) {
            if ($e->errorCode !== 'RISK_REVIEW_NOT_PENDING') {
                throw $e;
            }
        }
    }
}
