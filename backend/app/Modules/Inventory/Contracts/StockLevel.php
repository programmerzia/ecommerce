<?php

namespace App\Modules\Inventory\Contracts;

/** The counters of one variant at the selling location, as they were right after a ledger write. */
final readonly class StockLevel
{
    public function __construct(
        public int $variantId,
        public int $onHand,
        public int $reserved,
    ) {}

    public function available(): int
    {
        return $this->onHand - $this->reserved;
    }
}
