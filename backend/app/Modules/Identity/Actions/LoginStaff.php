<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\Staff;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

class LoginStaff
{
    private const MAX_ATTEMPTS = 5;

    private const LOCKOUT_SECONDS = 300;

    /** @return array{token: string, expires_at: string, staff: Staff} */
    public function handle(string $email, string $password, string $deviceName, ?string $ip = null): array
    {
        $key = 'staff-login:'.strtolower($email).'|'.$ip;

        if (RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)) {
            $retryAfter = RateLimiter::availableIn($key);

            throw new ApiException('RATE_LIMITED', __('Too many attempts. Try again in :seconds seconds.', ['seconds' => $retryAfter]), 429,
                ['retry_after' => $retryAfter], ['Retry-After' => (string) $retryAfter]);
        }

        $staff = Staff::where('email', $email)->first();

        // Same response for unknown email, wrong password and disabled account.
        if (! $staff || ! $staff->is_active || ! Hash::check($password, $staff->password)) {
            RateLimiter::hit($key, self::LOCKOUT_SECONDS);

            throw new ApiException('INVALID_CREDENTIALS', __('The email or password is incorrect'), 401);
        }

        RateLimiter::clear($key);

        $staff->forceFill(['last_login_at' => now()])->save();

        $expiresAt = now()->addHours((int) config('platform.tokens.staff_ttl_hours'));
        $token = $staff->createToken($deviceName, ['staff'], $expiresAt);

        Audit::record('staff.logged_in', $staff);

        return ['token' => $token->plainTextToken, 'expires_at' => $expiresAt->toIso8601String(), 'staff' => $staff];
    }
}
