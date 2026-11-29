<?php

namespace App\Platform\Sms;

/**
 * One implementation per SMS provider. The admin picks the driver in Settings > SMS ({@see SmsConfig}); env is the
 * default until then. Callers never send directly: dispatch {@see SendSmsJob} (OTP) or use the Notifications module so
 * a slow provider cannot block a request.
 */
interface SmsGateway
{
    /**
     * Never throws for a provider outcome: a rejection or an outage comes back as a failed {@see SmsResult}.
     *
     * @param  string  $phone  Normalized as 8801XXXXXXXXX (see BdPhone).
     * @param  bool  $otp  a sign-in code: exempt from the daily limit
     */
    public function send(string $phone, string $message, bool $otp = false): SmsResult;
}
