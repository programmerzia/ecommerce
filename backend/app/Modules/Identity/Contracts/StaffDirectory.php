<?php

namespace App\Modules\Identity\Contracts;

/** PUBLIC CONTRACT: staff names for display in other modules' screens (order notes, audit-style lists). */
interface StaffDirectory
{
    /**
     * @param  list<int>  $staffIds
     * @return array<int, string> staff id => name; ids of removed staff are simply missing
     */
    public function names(array $staffIds): array;
}
