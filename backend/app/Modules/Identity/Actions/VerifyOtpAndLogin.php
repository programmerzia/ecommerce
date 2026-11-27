<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Events\CustomerVerified;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\OtpChallenge;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class VerifyOtpAndLogin
{
    /**
     * Verifies the code and signs the customer in, creating the account on
     * first use (there is no separate registration step: ADR-010).
     *
     * @return array{token: string, expires_at: string, customer: Customer, is_new: bool}
     */
    public function handle(string $phone, string $code, string $deviceName, ?string $name = null): array
    {
        $this->consumeChallenge($phone, $code);

        return DB::transaction(function () use ($phone, $deviceName, $name) {
            $customer = Customer::withTrashed()->firstOrNew(['phone' => $phone]);
            $isNew = ! $customer->exists;

            if ($customer->trashed() || $customer->isBlocked()) {
                throw new ApiException('ACCOUNT_UNAVAILABLE', __('This account cannot be used. Please contact support.'), 403);
            }

            $customer->name ??= $name;
            $customer->phone_verified_at ??= now();
            $customer->last_login_at = now();
            $customer->save();

            CustomerVerified::dispatch($customer->id, $customer->phone);

            $expiresAt = now()->addDays((int) config('platform.tokens.customer_ttl_days'));
            $token = $customer->createToken($deviceName, ['customer'], $expiresAt);

            return [
                'token' => $token->plainTextToken,
                'expires_at' => $expiresAt->toIso8601String(),
                'customer' => $customer,
                'is_new' => $isNew,
            ];
        });
    }

    private function consumeChallenge(string $phone, string $code): void
    {
        $invalid = new ApiException('OTP_INVALID', __('The code is incorrect or has expired'), 422);

        $challenge = OtpChallenge::where('phone', $phone)
            ->where('purpose', OtpChallenge::PURPOSE_LOGIN)
            ->whereNull('consumed_at')
            ->where('expires_at', '>', now())
            ->latest('id')
            ->first();

        if ($challenge === null) {
            throw $invalid;
        }

        // Count the attempt before checking, atomically, so parallel guesses cannot exceed the limit.
        $counted = OtpChallenge::whereKey($challenge->id)
            ->where('attempts', '<', (int) config('platform.otp.max_verify_attempts'))
            ->increment('attempts');

        if ($counted === 0 || ! Hash::check($code, $challenge->code_hash)) {
            throw $invalid;
        }

        // Single use: only one request can flip consumed_at from null.
        $consumed = OtpChallenge::whereKey($challenge->id)->whereNull('consumed_at')->update(['consumed_at' => now()]);

        if ($consumed === 0) {
            throw $invalid;
        }
    }
}
