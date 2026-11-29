<?php

namespace App\Platform\Sms;

/** The outcome of one send. A driver returns this instead of throwing, so the caller can tell a retry from a rejection. */
final readonly class SmsResult
{
    private function __construct(
        public bool $sent,
        public bool $retryable,
        public ?string $providerRef,
        public ?string $error,
        public string $driver,
    ) {}

    public static function sent(string $driver, ?string $providerRef = null): self
    {
        return new self(true, false, $providerRef, null, $driver);
    }

    /** @param  bool  $retryable  true only for timeouts and 5xx; a provider rejection must never be retried (double charge). */
    public static function failed(string $driver, string $error, bool $retryable = false): self
    {
        return new self(false, $retryable, null, mb_substr($error, 0, 1000), $driver);
    }

    public function status(): string
    {
        return $this->sent ? 'sent' : 'failed';
    }
}
