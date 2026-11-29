<?php

namespace App\Modules\Returns\Support;

/** `RET-` + 8 characters from an alphabet without look-alikes, like order numbers. Retried on a collision. */
final class ReturnNumber
{
    private const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    public static function generate(): string
    {
        $out = 'RET-';
        for ($i = 0; $i < 8; $i++) {
            $out .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
        }

        return $out;
    }
}
