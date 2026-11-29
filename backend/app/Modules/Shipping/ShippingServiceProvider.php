<?php

namespace App\Modules\Shipping;

use App\Modules\Shipping\Contracts\DeliveryReports;
use App\Modules\Shipping\Contracts\DeliveryStatistics;
use App\Modules\Shipping\Contracts\OrderShipments;
use App\Modules\Shipping\Queries\DeliveryReportQueries;
use App\Modules\Shipping\Support\EloquentDeliveryStatistics;
use App\Modules\Shipping\Support\ShipmentService;
use App\Platform\Modules\ModuleServiceProvider;

class ShippingServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(OrderShipments::class, ShipmentService::class);
        $this->app->bind(DeliveryStatistics::class, EloquentDeliveryStatistics::class);   // RPT-01
        $this->app->bind(DeliveryReports::class, DeliveryReportQueries::class);   // RPT-03
    }
}
