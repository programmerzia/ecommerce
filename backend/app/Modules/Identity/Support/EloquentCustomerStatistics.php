<?php

namespace App\Modules\Identity\Support;

use App\Modules\Identity\Contracts\CustomerStatistics;
use App\Modules\Identity\Models\Customer;
use DateTimeInterface;

class EloquentCustomerStatistics implements CustomerStatistics
{
    public function total(): int
    {
        return Customer::query()->count();
    }

    public function registeredSince(DateTimeInterface $since): int
    {
        return Customer::query()->where('created_at', '>=', $since)->count();
    }

    public function registeredBetween(DateTimeInterface $from, DateTimeInterface $to): int
    {
        return Customer::query()->where('created_at', '>=', $from)->where('created_at', '<', $to)->count();
    }
}
