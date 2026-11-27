<?php

namespace App\Modules\Geo\Contracts;

use App\Modules\Geo\Models\DeliveryZone;
use App\Platform\Http\ApiException;

/**
 * PUBLIC CONTRACT of the Geo module. Other modules (Checkout, Shipping)
 * depend on this interface, never on Geo's models or actions directly.
 */
interface DeliveryZoneResolver
{
    /**
     * The zone that governs delivery to an upazila/thana: its own override
     * if it has one, otherwise its district's zone.
     *
     * @throws ApiException LOCATION_NOT_SERVICEABLE when the upazila or its zone is inactive or unknown.
     */
    public function forUpazila(int $upazilaId): DeliveryZone;

    /**
     * The same resolution as forUpazila(), returned as plain data together with the upazila's district
     * and division (ids and names), for pricing delivery and freezing an address snapshot.
     *
     * @throws ApiException LOCATION_NOT_SERVICEABLE when the upazila or its zone is inactive or unknown.
     */
    public function areaForUpazila(int $upazilaId): DeliveryArea;
}
