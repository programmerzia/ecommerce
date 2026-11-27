<?php

namespace App\Modules\Identity\Support;

use App\Modules\Identity\Contracts\CustomerLocales;
use App\Modules\Identity\Models\Customer;

class EloquentCustomerLocales implements CustomerLocales
{
    public function for(int $customerId): ?string
    {
        return Customer::query()->whereKey($customerId)->value('locale');
    }
}
