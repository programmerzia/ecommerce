<?php

/*
| Payment methods (ADR-015). A method is offered only when it is enabled here AND the Payments module has a
| driver for its provider. Launch is COD only (owner decision): the online methods are listed so the
| storefront can show them as unavailable, and stay off until a provider driver exists (PAY-03).
*/

return [
    // Display order is the order of this list.
    'methods' => [
        'cod' => [
            'provider' => 'cod',
            'enabled' => (bool) env('PAYMENT_COD_ENABLED', true),
            'online' => false,
            'name_en' => 'Cash on Delivery',
            'name_bn' => 'ক্যাশ অন ডেলিভারি',
        ],
        'bkash' => [
            'provider' => env('PAYMENT_BKASH_PROVIDER'),
            'enabled' => (bool) env('PAYMENT_BKASH_ENABLED', false),
            'online' => true,
            'name_en' => 'bKash',
            'name_bn' => 'বিকাশ',
        ],
        'nagad' => [
            'provider' => env('PAYMENT_NAGAD_PROVIDER'),
            'enabled' => (bool) env('PAYMENT_NAGAD_ENABLED', false),
            'online' => true,
            'name_en' => 'Nagad',
            'name_bn' => 'নগদ',
        ],
        'card' => [
            'provider' => env('PAYMENT_CARD_PROVIDER'),
            'enabled' => (bool) env('PAYMENT_CARD_ENABLED', false),
            'online' => true,
            'name_en' => 'Card',
            'name_bn' => 'কার্ড',
        ],
    ],

    // Minutes an online order holds its stock while unpaid (ADR-013). COD reservations never expire.
    'online_reservation_minutes' => 15,

    // POST /checkout/place-order per customer / guest token / IP.
    'place_order_limit_per_minute' => 20,
];
