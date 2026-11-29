<?php

namespace App\Platform\Support;

/**
 * Bangladeshi mobile numbers. Stored and compared everywhere in one canonical
 * form: 8801XXXXXXXXX (13 digits, no plus sign).
 */
final class BdPhone
{
    private const CANONICAL = '/^8801[3-9]\d{8}$/';

    /** Returns the canonical form, or null when the input is not a valid BD mobile number. */
    public static function normalize(?string $input): ?string
    {
        $latin = strtr((string) $input, ['০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4', '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9']);
        $digits = preg_replace('/\D+/', '', $latin);

        $candidate = match (true) {
            strlen($digits) === 11 && str_starts_with($digits, '01') => '88'.$digits,
            strlen($digits) === 10 && str_starts_with($digits, '1') => '880'.$digits,
            default => $digits,
        };

        return preg_match(self::CANONICAL, $candidate) ? $candidate : null;
    }

    public static function isValid(?string $input): bool
    {
        return self::normalize($input) !== null;
    }

    /** 8801711223344 -> 01711223344, the form customers recognise. */
    public static function local(string $canonical): string
    {
        return '0'.substr($canonical, 3);
    }
}
