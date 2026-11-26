<?php

namespace App\Modules\Geo;

use App\Modules\Geo\Actions\ResolveDeliveryZone;
use App\Modules\Geo\Contracts\DeliveryZoneResolver;
use App\Platform\Modules\ModuleServiceProvider;

class GeoServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        // Bind every public contract of the module to its implementation here.
        $this->app->bind(DeliveryZoneResolver::class, ResolveDeliveryZone::class);
    }
}
