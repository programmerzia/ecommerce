<?php

namespace App\Modules\Identity\Support;

use App\Modules\Identity\Contracts\CustomerDirectory;
use App\Modules\Identity\Models\Customer;

class EloquentCustomerDirectory implements CustomerDirectory
{
    public function names(array $customerIds): array
    {
        if ($customerIds === []) {
            return [];
        }

        return Customer::query()->withTrashed()->whereIn('id', $customerIds)->whereNotNull('name')->pluck('name', 'id')->all();
    }
}
