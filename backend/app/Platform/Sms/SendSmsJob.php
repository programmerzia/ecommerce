<?php

namespace App\Platform\Sms;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use RuntimeException;

/** Sends an OTP text. Retries only a retryable failure (timeout, 5xx); a rejection is final so it is never charged twice. */
class SendSmsJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [30, 120];

    public function __construct(public string $phone, public string $message)
    {
        $this->onQueue('notifications');
    }

    public function handle(SmsGateway $gateway): void
    {
        $result = $gateway->send($this->phone, $this->message, true);

        if ($result->retryable) {
            throw new RuntimeException('SMS provider unavailable: '.$result->error);
        }
    }
}
