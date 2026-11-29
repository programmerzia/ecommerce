<?php

namespace App\Modules\Orders\Contracts;

use App\Platform\Money\Money;
use Carbon\CarbonInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * PUBLIC CONTRACT of the Orders module for the admin customer screens (Identity, FND-12): a customer's order history
 * and totals, by the customer's numeric id. Orders placed as a guest and later linked to the account are included
 * (the link is the order's customer id).
 */
interface CustomerOrders
{
    /**
     * Newest first.
     *
     * @return LengthAwarePaginator<int, CustomerOrderRow>
     */
    public function page(int $customerId, int $perPage): LengthAwarePaginator;

    /**
     * `orders` every order, `cancelled` the cancelled ones, `spent` the grand total of the orders that are not
     * cancelled, `last_order_at` the newest placement (null with no order).
     *
     * @return array{orders: int, cancelled: int, spent: Money, last_order_at: CarbonInterface|null}
     */
    public function summary(int $customerId): array;

    /**
     * `summary()` for many customers in one query (the admin customer list). A customer with no order gets the empty summary.
     *
     * @param  list<int>  $customerIds
     * @return array<int, array{orders: int, cancelled: int, spent: Money, last_order_at: CarbonInterface|null}>
     */
    public function summaries(array $customerIds): array;
}
