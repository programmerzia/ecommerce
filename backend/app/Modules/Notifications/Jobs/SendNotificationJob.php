<?php

namespace App\Modules\Notifications\Jobs;

use App\Modules\Notifications\Models\NotificationLog;
use App\Platform\Sms\SmsGateway;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

/**
 * Delivers one `notification_logs` row. Only a `queued` row is sent, so a redelivered job cannot send twice.
 * A provider error is written to the row (status `failed`, `error`) and swallowed: a failed text never fails the
 * order flow. Re-queueing a failed message is a staff decision, not an automatic retry that could double-send.
 */
class SendNotificationJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public function __construct(public int $logId)
    {
        $this->onQueue('notifications');
    }

    public function handle(SmsGateway $sms): void
    {
        $log = NotificationLog::query()->where('channel', 'sms')->find($this->logId);
        if (! $log || $log->status !== NotificationLog::QUEUED) {
            return;
        }

        try {
            $sms->send($log->recipient, $log->body);
            $log->update(['status' => NotificationLog::SENT, 'sent_at' => now()]);
        } catch (Throwable $e) {
            $log->update(['status' => NotificationLog::FAILED, 'error' => mb_substr($e->getMessage(), 0, 1000)]);
            report($e);
        }
    }
}
