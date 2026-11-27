<?php

namespace App\Modules\Identity\Support;

use App\Modules\Identity\Contracts\StaffDirectory;
use App\Modules\Identity\Models\Staff;

class EloquentStaffDirectory implements StaffDirectory
{
    public function names(array $staffIds): array
    {
        $ids = array_values(array_unique(array_map('intval', $staffIds)));

        return $ids === [] ? [] : Staff::withTrashed()->whereIn('id', $ids)->pluck('name', 'id')->all();
    }
}
