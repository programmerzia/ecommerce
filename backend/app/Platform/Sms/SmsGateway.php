<?php

namespace App\Platform\Sms;

/**
 * One implementation per SMS provider. Select with SMS_DRIVER
 * (config/platform.php). Callers never send directly: dispatch
 * {@see SendSmsJob} so a slow provider cannot block a request.
 */
interface SmsGateway
{
    /**
     * @param  string  $phone  Normalized as 8801XXXXXXXXX (see BdPhone).
     *
     * @throws \Throwable when the provider rejects the message, so the job retries.
     */
    public function send(string $phone, string $message): void;
}
