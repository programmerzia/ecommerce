<?php

namespace App\Platform\Sms;

use Illuminate\Support\Facades\Cache;

/** Builds the gateway from the current {@see SmsConfig} and keeps the day's send counter. */
final class SmsManager
{
    /** The raw provider driver, without the master switch or the daily limit. Used by the test-send endpoint. */
    public static function driver(?SmsConfig $config = null): SmsGateway
    {
        $c = $config ?? SmsConfig::current();

        return match ($c->driver) {
            'log' => new LogSmsGateway,
            'onecodesoft' => new OneCodeSoftGateway((string) $c->apiToken, $c->senderId, $c->baseUrl),
            'ssl_wireless' => new SslWirelessGateway((string) $c->apiToken, $c->sid !== '' ? $c->sid : $c->senderId, $c->baseUrl),
            default => new NullSmsGateway,
        };
    }

    public static function counterKey(): string
    {
        return 'sms:sent:'.now()->format('Y-m-d');
    }

    public static function sentToday(): int
    {
        return (int) Cache::get(self::counterKey(), 0);
    }

    public static function countSent(): void
    {
        $key = self::counterKey();
        Cache::add($key, 0, now()->addDays(2));
        Cache::increment($key);
    }
}
