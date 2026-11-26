<?php

namespace App\Platform\Http;

use Illuminate\Http\Request;

final class Pagination
{
    public const DEFAULT = 20;

    public const MAX = 100;

    /** Reads ?per_page= and keeps it between 1 and 100, so a client cannot ask for a million rows. */
    public static function perPage(Request $request): int
    {
        return max(1, min(self::MAX, $request->integer('per_page', self::DEFAULT)));
    }
}
