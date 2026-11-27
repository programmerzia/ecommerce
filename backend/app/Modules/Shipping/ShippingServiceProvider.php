<?php

namespace App\Modules\Shipping;

use App\Modules\Shipping\Contracts\OrderShipments;
use App\Modules\Shipping\Support\ShipmentService;
use App\Platform\Modules\ModuleServiceProvider;

class ShippingServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(OrderShipments::class, ShipmentService::class);
    }
}
