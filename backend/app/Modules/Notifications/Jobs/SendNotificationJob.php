<?php

namespace App\Modules\Notifications\Jobs;

use App\Modules\Notifications\Models\NotificationLog;
use App\Platform\Sms\SmsGateway;
use App\Platform\Sms\SmsResult;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

/**
 * Delivers one `notification_logs` row. Only a `queued` row is sent, so a redelivered job cannot send twice.
 * A retryable failure (timeout, 5xx) is released for another try (3 tries, 30s then 120s) and the row stays `queued`
 * with the last error; a provider rejection or the last failed try marks the row `failed` and is never retried
 * automatically (it could be charged twice). A failed text never fails the order flow; staff can resend it.
 */
class SendNotificationJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [30, 120];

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
            $result = $sms->send($log->recipient, $log->body);
        } catch (Throwable $e) {
            report($e);
            $result = SmsResult::failed((string) $log->driver, $e->getMessage());
        }

        if ($result->sent) {
            $log->update([
                'status' => NotificationLog::SENT, 'sent_at' => now(), 'driver' => $result->driver,
                'provider_message_id' => $result->providerRef, 'error' => null,
            ]);

            return;
        }

        $update = ['driver' => $result->driver, 'error' => $result->error];

        if ($result->retryable && $this->attempts() < $this->tries && $this->job !== null) {
            $log->update($update); // stays queued
            $this->release($this->backoff[$this->attempts() - 1] ?? 120);

            return;
        }

        $log->update($update + ['status' => NotificationLog::FAILED]);
    }
}
