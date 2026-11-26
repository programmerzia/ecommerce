<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Identity\Models\OtpChallenge;
use App\Platform\Http\ApiException;
use App\Platform\Sms\SendSmsJob;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

class RequestOtp
{
    /**
     * @param  string  $phone  Canonical 8801XXXXXXXXX.
     * @return array{expires_in: int}
     */
    public function handle(string $phone, string $purpose = OtpChallenge::PURPOSE_LOGIN, ?string $ip = null): array
    {
        $this->throttle($phone, $ip);

        // Only the newest code is ever valid.
        OtpChallenge::where('phone', $phone)->where('purpose', $purpose)->whereNull('consumed_at')
            ->update(['consumed_at' => now()]);

        $code = $this->generateCode();
        $ttl = (int) config('platform.otp.ttl_seconds');

        OtpChallenge::create([
            'phone' => $phone,
            'purpose' => $purpose,
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addSeconds($ttl),
            'ip' => $ip,
        ]);

        SendSmsJob::dispatch($phone, __('Your verification code is :code. It expires in :minutes minutes. Never share it with anyone.', [
            'code' => $code,
            'minutes' => (int) ceil($ttl / 60),
        ]));

        return ['expires_in' => $ttl];
    }

    private function throttle(string $phone, ?string $ip): void
    {
        $window = (int) config('platform.otp.send_window_seconds');

        $limits = [
            'otp:phone:'.$phone => (int) config('platform.otp.max_sends'),
            // One device cycling through many numbers burns SMS budget; cap it too.
            'otp:ip:'.($ip ?? 'unknown') => (int) config('platform.otp.max_sends') * 5,
        ];

        foreach ($limits as $key => $max) {
            if (RateLimiter::tooManyAttempts($key, $max)) {
                $retryAfter = RateLimiter::availableIn($key);

                throw new ApiException('OTP_RATE_LIMITED', __('Too many codes requested. Try again in :seconds seconds.', ['seconds' => $retryAfter]), 429,
                    ['retry_after' => $retryAfter], ['Retry-After' => (string) $retryAfter]);
            }
        }

        foreach (array_keys($limits) as $key) {
            RateLimiter::hit($key, $window);
        }
    }

    private function generateCode(): string
    {
        $fixed = config('platform.otp.fixed_code');

        if ($fixed && app()->environment(['local', 'testing'])) {
            return (string) $fixed;
        }

        $length = (int) config('platform.otp.length');

        return str_pad((string) random_int(0, (10 ** $length) - 1), $length, '0', STR_PAD_LEFT);
    }
}
