<?php

namespace App\Modules\Returns\Contracts;

/**
 * PUBLIC CONTRACT of the Returns module, used by Orders to show `return_eligible_until` and each line's
 * `returnable_quantity` on the order (RET-01).
 *
 * A line's returnable quantity = units delivered (in delivered shipments) - units held by returns of the order
 * (requested quantity of an open return, received quantity of a received / refunded / closed one; rejected and
 * cancelled returns hold nothing), and 0 once the window (delivery time + setting `return_window_days`) has passed.
 */
interface ReturnEligibility
{
    public function forOrder(int $orderId): ReturnWindow;
}
