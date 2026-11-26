<?php

namespace App\Modules\Geo\Actions;

use App\Modules\Geo\Contracts\DeliveryZoneResolver;
use App\Modules\Geo\Models\DeliveryZone;
use App\Modules\Geo\Models\Upazila;
use App\Platform\Http\ApiException;

class ResolveDeliveryZone implements DeliveryZoneResolver
{
    public function forUpazila(int $upazilaId): DeliveryZone
    {
        $upazila = Upazila::with(['deliveryZone', 'district.deliveryZone'])
            ->where('is_active', true)
            ->find($upazilaId);

        $zone = $upazila?->deliveryZone ?? $upazila?->district->deliveryZone;

        if ($zone === null || ! $zone->is_active) {
            throw new ApiException('LOCATION_NOT_SERVICEABLE', __('We do not deliver to this area yet'), 422);
        }

        return $zone;
    }
}
