<?php

namespace App\Modules\Engagement\Support;

/** "Rahim Uddin" -> "Rahim U.": enough to read as a person, not enough to find one. */
final class ReviewerName
{
    public static function mask(?string $name): string
    {
        $parts = preg_split('/\s+/u', trim((string) $name), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return match (count($parts)) {
            0 => __('Customer'),
            1 => $parts[0],
            default => $parts[0].' '.mb_substr(end($parts), 0, 1).'.',
        };
    }
}
