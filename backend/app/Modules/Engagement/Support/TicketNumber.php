<?php

namespace App\Modules\Engagement\Support;

use App\Modules\Engagement\Models\SupportTicket;

/** `TKT-` and eight characters without the look-alikes (no 0/O, 1/I): easy to read out over the phone. */
final class TicketNumber
{
    private const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

    public static function next(): string
    {
        do {
            $number = 'TKT-'.collect(range(1, 8))->map(fn () => self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)])->implode('');
        } while (SupportTicket::query()->where('ticket_number', $number)->exists());

        return $number;
    }
}
