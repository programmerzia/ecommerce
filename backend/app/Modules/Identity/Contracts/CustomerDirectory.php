<?php

namespace App\Modules\Identity\Contracts;

/** PUBLIC CONTRACT: customer names for other modules' screens (Engagement shows a masked reviewer name). */
interface CustomerDirectory
{
    /**
     * @param  list<int>  $customerIds
     * @return array<int, string> customer id => name; customers without a name or removed are missing
     */
    public function names(array $customerIds): array;
}
