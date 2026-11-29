<?php

namespace App\Platform\Sms;

use Illuminate\Support\Facades\Log;

/** Development driver: writes the SMS to the log instead of sending it. */
class LogSmsGateway implements SmsGateway
{
    public function send(string $phone, string $message, bool $otp = false): SmsResult
    {
        Log::info('[sms:log] '.$phone.' :: '.$message);

        return SmsResult::sent('log');
    }
}
