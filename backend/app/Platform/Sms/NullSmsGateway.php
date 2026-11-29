<?php

namespace App\Platform\Sms;

/** Sends nothing and reports success. For environments that must stay silent. */
class NullSmsGateway implements SmsGateway
{
    public function send(string $phone, string $message, bool $otp = false): SmsResult
    {
        return SmsResult::sent('null');
    }
}
