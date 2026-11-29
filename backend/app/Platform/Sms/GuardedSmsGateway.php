<?php

namespace App\Platform\Sms;

use Illuminate\Support\Facades\Log;

/**
 * What the app resolves as {@see SmsGateway}: the configured driver behind the master switch and the daily limit.
 * OTP codes ignore the daily limit (a customer must always be able to sign in) but not the master switch.
 * A blocked message is a non-retryable failure with a plain reason, which Notifications stores on the log row.
 */
final class GuardedSmsGateway implements SmsGateway
{
    public function send(string $phone, string $message, bool $otp = false): SmsResult
    {
        $config = SmsConfig::current();

        if (! $config->sendingEnabled) {
            Log::warning('[sms] not sent: sending is switched off in Settings > SMS.');

            return SmsResult::failed($config->driver, 'SMS sending is switched off.');
        }

        if (! $otp && $config->dailyLimit > 0 && SmsManager::sentToday() >= $config->dailyLimit) {
            Log::warning('[sms] not sent: daily limit of '.$config->dailyLimit.' reached.');

            return SmsResult::failed($config->driver, 'Daily SMS limit of '.$config->dailyLimit.' reached.');
        }

        $result = SmsManager::driver($config)->send($phone, $message, $otp);

        if ($result->sent) {
            SmsManager::countSent();
        } else {
            Log::warning('[sms] '.$result->driver.' failed: '.$result->error);
        }

        return $result;
    }
}
