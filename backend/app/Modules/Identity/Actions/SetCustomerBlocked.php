<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\Customer;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class SetCustomerBlocked
{
    /**
     * Blocks or unblocks a customer (FND-12). Blocking signs them out everywhere (tokens revoked) and refuses their
     * next OTP sign-in (ACCOUNT_UNAVAILABLE); their orders stay as they are. Audited with the staff reason. Repeating
     * a change writes nothing.
     */
    public function handle(Customer $customer, bool $blocked, ?string $reason = null): Customer
    {
        return DB::transaction(function () use ($customer, $blocked, $reason) {
            $customer = Customer::query()->lockForUpdate()->findOrFail($customer->id);
            $status = $blocked ? Customer::STATUS_BLOCKED : Customer::STATUS_ACTIVE;

            if ($customer->status === $status) {
                return $customer;
            }

            $before = $customer->status;
            $customer->forceFill(['status' => $status])->save();
            if ($blocked) {
                $customer->tokens()->delete();
            }

            Audit::record($blocked ? 'customer.blocked' : 'customer.unblocked', $customer, ['status' => $before], ['status' => $status, 'reason' => $reason]);

            return $customer;
        });
    }
}
