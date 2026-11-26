<?php

use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\Staff;

/*
| Two separate populations, two guards, both token based (Sanctum).
| See docs/ARD.md ADR-010.
|
|   customer -> shoppers. Phone + OTP. Routes use `auth:customer`.
|   staff    -> back-office users. Email + password + roles. `auth:staff`.
|
| A customer token can never authenticate on a staff route or the reverse:
| Sanctum rejects a token whose owner model does not match the guard's provider.
*/

return [

    'defaults' => [
        'guard' => 'customer',
        'passwords' => 'staff',
    ],

    'guards' => [
        'customer' => [
            'driver' => 'sanctum',
            'provider' => 'customers',
        ],
        'staff' => [
            'driver' => 'sanctum',
            'provider' => 'staff',
        ],
    ],

    'providers' => [
        'customers' => [
            'driver' => 'eloquent',
            'model' => Customer::class,
        ],
        'staff' => [
            'driver' => 'eloquent',
            'model' => Staff::class,
        ],
    ],

    'passwords' => [
        'staff' => [
            'provider' => 'staff',
            'table' => 'password_reset_tokens',
            'expire' => 60,
            'throttle' => 60,
        ],
    ],

    'password_timeout' => env('AUTH_PASSWORD_TIMEOUT', 10800),

];
