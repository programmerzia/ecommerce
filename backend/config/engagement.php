<?php

return [
    // Support tickets a customer or an IP may open or answer per minute (ENG-03).
    'ticket_limit_per_minute' => (int) env('SUPPORT_TICKET_LIMIT_PER_MINUTE', 5),
];
