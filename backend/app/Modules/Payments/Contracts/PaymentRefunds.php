<?php

namespace App\Modules\Payments\Contracts;

use App\Platform\Http\ApiException;

/**
 * PUBLIC CONTRACT of the Payments module for refunds (PAY-08), used by Returns (RET-03) and the admin order view.
 *
 * refund() never lets the refunded total pass what was collected: one conditional statement
 * `UPDATE payments SET refunded_amount = refunded_amount + :a WHERE id = :id AND status IN ('paid', 'partially_refunded')
 * AND refunded_amount + :a <= amount`, inside the caller's transaction (a savepoint) or its own
 * `DB::transaction(..., 3)`. A manual refund is `completed` at once with a `refund_transactions` row, and the
 * payment moves to `partially_refunded` or `refunded` through its state machine. A gateway refund (`original`)
 * is `pending`; the provider is called by a queued job after commit. `RefundCompleted` is dispatched after commit.
 */
interface PaymentRefunds
{
    /**
     * @throws ApiException NOT_FOUND (404) no such payment; PAYMENT_NOT_COLLECTED (409) the payment was never
     *                      collected (a COD order not delivered, a failed or cancelled payment); REFUND_EXCEEDS_PAYMENT
     *                      (422) the amount is above what is left to refund; REFUND_METHOD_UNAVAILABLE (422) `original`
     *                      for a payment without a gateway (COD)
     */
    public function refund(RefundRequest $request): RefundView;

    /**
     * @param  list<int>  $orderIds
     * @return array<int, list<RefundView>> keyed by order id, oldest first
     */
    public function forOrders(array $orderIds): array;

    /**
     * @param  list<int>  $returnIds
     * @return array<int, list<RefundView>> keyed by return id, oldest first
     */
    public function forReturns(array $returnIds): array;
}
