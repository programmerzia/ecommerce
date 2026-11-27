<?php

use App\Modules\Shipping\Couriers\ManualCourier;

return [
    /*
    | Courier code => driver class (Shipping\Contracts\CourierGateway). A courier is offered when it has a driver
    | here and an enabled row in `couriers`. Launch: `manual` only (SHP-11); API couriers arrive with SHP-04.
    */
    'drivers' => [
        ManualCourier::CODE => ManualCourier::class,
    ],
];
