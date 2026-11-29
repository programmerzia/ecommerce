<?php

namespace App\Platform\Sms;

use Illuminate\Support\Facades\Crypt;
use Throwable;

/** The effective SMS configuration (database row, else env defaults) with the token already decrypted. Never serialise it. */
final readonly class SmsConfig
{
    public const DRIVERS = ['log', 'null', 'onecodesoft', 'ssl_wireless'];

    public function __construct(
        public string $driver,
        public string $baseUrl,
        public string $senderId,
        public string $sid,
        public ?string $apiToken,
        public bool $sendingEnabled,
        public int $dailyLimit,
    ) {}

    public static function current(): self
    {
        $row = SmsSetting::query()->find(1);

        if ($row === null) {
            $env = (array) config('platform.sms');

            return new self(
                (string) ($env['driver'] ?? 'log'), (string) ($env['base_url'] ?? ''), (string) ($env['sender_id'] ?? ''),
                (string) ($env['sid'] ?? ''), ($env['api_token'] ?? '') !== '' ? (string) $env['api_token'] : null,
                (bool) ($env['sending_enabled'] ?? true), (int) ($env['daily_limit'] ?? 0),
            );
        }

        return new self(
            (string) $row->driver, (string) $row->base_url, (string) $row->sender_id, (string) $row->sid,
            self::decrypt($row->api_token), (bool) $row->sending_enabled, (int) $row->daily_limit,
        );
    }

    public static function encrypt(string $token): string
    {
        return Crypt::encryptString($token);
    }

    private static function decrypt(?string $stored): ?string
    {
        if ($stored === null || $stored === '') {
            return null;
        }

        try {
            return Crypt::decryptString($stored);
        } catch (Throwable) {
            return null; // APP_KEY rotated: treat as no token rather than fail the page
        }
    }
}
