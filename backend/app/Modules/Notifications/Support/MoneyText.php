<?php

namespace App\Modules\Notifications\Support;

use App\Platform\Money\Money;

/** "Tk1,450" for a message body (the taka sign is not a GSM-7 character: it would turn an English SMS into a 70-character Unicode one), from integer poisha (paisa shown only when not zero). */
final class MoneyText
{
    public static function format(Money $amount): string
    {
        $taka = intdiv($amount->poisha, 100);
        $paisa = $amount->poisha % 100;

        return 'Tk'.number_format($taka).($paisa === 0 ? '' : '.'.str_pad((string) $paisa, 2, '0', STR_PAD_LEFT));
    }
}
