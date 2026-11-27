<?php

return [
    // Guest order lookups (POST /orders/track and /orders/cancel): requests per minute per IP.
    'lookup_limit_per_minute' => (int) env('ORDERS_LOOKUP_LIMIT_PER_MINUTE', 10),
];
