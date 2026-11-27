<?php

namespace App\Modules\Identity\Contracts;

/** PUBLIC CONTRACT: a customer's saved language, for messages (Notifications). */
interface CustomerLocales
{
    /** `en` or `bn`; null when the customer does not exist. */
    public function for(int $customerId): ?string;
}
