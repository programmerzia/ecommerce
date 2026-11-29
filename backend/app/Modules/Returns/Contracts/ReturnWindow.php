<?php

namespace App\Modules\Returns\Contracts;

use Carbon\CarbonInterface;

/** Whether an order can still be returned, and how much of each line. */
final readonly class ReturnWindow
{
    /** @param  array<int, int>  $returnable  order item id => units that can still be returned (0 when the window is closed) */
    public function __construct(
        /** Delivery time + `return_window_days`; null when nothing of the order has been delivered. */
        public ?CarbonInterface $eligibleUntil,
        public array $returnable,
    ) {}

    public function isOpen(?CarbonInterface $now = null): bool
    {
        return $this->eligibleUntil !== null && ($now ?? now())->lessThanOrEqualTo($this->eligibleUntil);
    }
}
