<?php

namespace App\Modules\Notifications\Actions;

use App\Platform\Audit\Audit;
use App\Platform\Sms\SmsManager;
use App\Platform\Sms\SmsResult;

class SendTestSms
{
    /** Sends synchronously through the configured driver, bypassing the master switch and daily limit (it is a test). */
    public function handle(string $phone, ?string $message): SmsResult
    {
        $result = SmsManager::driver()->send($phone, $message ?: __('Test message from your store.'), true);

        Audit::record('sms_settings.test_sent', null, null, ['driver' => $result->driver, 'status' => $result->status(), 'recipient' => $phone]);

        return $result;
    }
}
