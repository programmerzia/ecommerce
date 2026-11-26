<?php

namespace App\Platform\Sms;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class SendSmsJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [5, 30];

    public function __construct(public string $phone, public string $message)
    {
        $this->onQueue('notifications');
    }

    public function handle(SmsGateway $gateway): void
    {
        $gateway->send($this->phone, $this->message);
    }
}
