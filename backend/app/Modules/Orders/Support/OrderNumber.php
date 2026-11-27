<?php

namespace App\Modules\Orders\Support;

/**
 * Random, non-sequential order numbers: `ORD-` + 8 characters from a 31-symbol alphabet without the
 * look-alikes 0/O, 1/I/L (about 8.5 x 10^11 values), read aloud over the phone without confusion.
 * Uniqueness is the `orders.order_number` unique key; CreateOrder retries on a collision.
 */
final class OrderNumber
{
    public const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    public const PATTERN = '/^ORD-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/';

    public static function generate(): string
    {
        $max = strlen(self::ALPHABET) - 1;
        $out = 'ORD-';
        for ($i = 0; $i < 8; $i++) {
            $out .= self::ALPHABET[random_int(0, $max)];
        }

        return $out;
    }
}
