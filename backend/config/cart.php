<?php

return [
    // Most units of one variant on one line, and most distinct lines in one cart.
    'max_quantity_per_line' => (int) env('CART_MAX_QUANTITY_PER_LINE', 10),
    'max_lines' => (int) env('CART_MAX_LINES', 50),

    // Guest carts with no write for this many days are deleted by `cart:prune-guest` (daily, CRT-06).
    'guest_prune_days' => (int) env('CART_GUEST_PRUNE_DAYS', 30),

    // Cart writes (add, update, remove, clear, coupon, merge) per minute per customer or guest token.
    'write_limit_per_minute' => (int) env('CART_WRITE_LIMIT_PER_MINUTE', 60),

    'wishlist_max_items' => (int) env('WISHLIST_MAX_ITEMS', 200),
];
