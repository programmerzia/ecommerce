<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerAddress;
use Illuminate\Support\Facades\DB;

class SetDefaultAddress
{
    public function handle(CustomerAddress $address): CustomerAddress
    {
        return DB::transaction(function () use ($address) {
            Customer::query()->whereKey($address->customer_id)->lockForUpdate()->value('id');

            CustomerAddress::query()->where('customer_id', $address->customer_id)->where('is_default', true)->update(['is_default' => false]);
            $address->update(['is_default' => true]);

            return $address->refresh();
        }, 3);
    }
}
