<?php

namespace App\Modules\Payments\Contracts;

use App\Modules\Orders\Contracts\Actor;
use App\Platform\Http\ApiException;
use Illuminate\Database\Query\Builder;

/**
 * PUBLIC CONTRACT of the Payments module, used by Checkout (and later Orders, Shipping, Returns).
 *
 * Every status change goes through transition(): checked against the payment transition map, applied with
 * `UPDATE payments SET status = :to WHERE id = :id AND status = :from`, and recorded as a `payment` row
 * in the order's status history (through Orders\Contracts\OrderHistory) and an audit row, in one
 * transaction (a savepoint inside the caller's).
 */
interface OrderPayments
{
    /** @return list<PaymentMethodOption> every known method, in display order, enabled or not */
    public function methods(): array;

    public function method(string $code): ?PaymentMethodOption;

    /**
     * Creates the order's payment through the method's driver, inside the caller's transaction: the
     * `payments` row in the driver's initial status (COD: `pending`), its first history row, and a
     * `payment_attempts` row when the driver made one (online methods; none exist yet).
     *
     * @throws ApiException PAYMENT_METHOD_UNAVAILABLE (422) when the method is unknown or not enabled
     */
    public function start(PaymentIntent $intent): StartedPayment;

    /**
     * @throws ApiException NOT_FOUND (404); INVALID_STATUS_TRANSITION (409) illegal move or concurrent change
     */
    public function transition(string $paymentPublicId, PaymentStatus $to, Actor $actor, ?string $note = null): PaymentStatus;

    /**
     * The payments of the given orders, keyed by order id (one per order today).
     *
     * @param  list<int>  $orderIds
     * @return array<int, StartedPayment>
     */
    public function forOrders(array $orderIds): array;

    /**
     * A query selecting `order_id` of every order whose payment has the given status, for callers that filter
     * in SQL (the admin order list's `payment_status` filter): `whereIn('orders.id', $subquery)`.
     */
    public function orderIdsWithStatus(PaymentStatus $status): Builder;
}
