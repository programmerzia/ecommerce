<?php

namespace App\Modules\Returns\Contracts;

/** PUBLIC CONTRACT of the Returns module for other modules' admin lists (Payments' refund list). Read only. */
interface ReturnDirectory
{
    /**
     * @param  list<int>  $returnIds
     * @return array<int, string> return id => public id
     */
    public function publicIds(array $returnIds): array;
}
