<?php

namespace App\Modules\Orders\Support;

use App\Modules\Orders\Contracts\PhoneBlocklist;
use App\Modules\Orders\Models\BlockedPhone;

class EloquentPhoneBlocklist implements PhoneBlocklist
{
    public function blocksAny(string ...$phones): bool
    {
        $phones = array_values(array_unique(array_filter($phones)));

        return $phones !== [] && BlockedPhone::query()->whereIn('phone', $phones)->exists();
    }
}
