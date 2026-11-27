<?php

namespace App\Modules\Orders\Contracts;

/**
 * PUBLIC CONTRACT: whether someone has ordered before, for first-order-only coupons (Promotions, PRM-02).
 * A cancelled order does not count. Matches the customer id or the normalised phone (`8801XXXXXXXXX`), so a guest
 * who ordered with a phone is not "new" when signed in, and the other way round. One query.
 */
interface PastOrders
{
    public function hasOrdered(?int $customerId, ?string $phone): bool;
}
