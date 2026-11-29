<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerAddress;
use Illuminate\Support\Facades\DB;

class DeleteAddress
{
    /** Deleting the default promotes the most recently saved remaining address, so a customer with addresses always has a default. */
    public function handle(CustomerAddress $address): void
    {
        DB::transaction(function () use ($address) {
            Customer::query()->whereKey($address->customer_id)->lockForUpdate()->value('id');

            $wasDefault = CustomerAddress::query()->whereKey($address->id)->value('is_default');
            $address->delete();

            if ($wasDefault) {
                $next = CustomerAddress::query()->where('customer_id', $address->customer_id)->latest('id')->first();
                $next?->update(['is_default' => true]);
            }
        }, 3);
    }
}
