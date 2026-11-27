<?php

namespace App\Modules\Geo\Actions;

use App\Modules\Geo\Contracts\DeliveryArea;
use App\Modules\Geo\Contracts\DeliveryZoneResolver;
use App\Modules\Geo\Models\DeliveryZone;
use App\Modules\Geo\Models\Upazila;
use App\Platform\Http\ApiException;

class ResolveDeliveryZone implements DeliveryZoneResolver
{
    public function forUpazila(int $upazilaId): DeliveryZone
    {
        return $this->resolve($upazilaId, withNames: false)[1];
    }

    public function areaForUpazila(int $upazilaId): DeliveryArea
    {
        [$upazila, $zone] = $this->resolve($upazilaId, withNames: true);
        $district = $upazila->district;
        $division = $district->division;

        return new DeliveryArea(
            upazilaId: $upazila->id,
            upazilaNameEn: $upazila->name_en,
            upazilaNameBn: $upazila->name_bn,
            districtId: $district->id,
            districtNameEn: $district->name_en,
            districtNameBn: $district->name_bn,
            divisionId: $division->id,
            divisionNameEn: $division->name_en,
            divisionNameBn: $division->name_bn,
            zoneCode: $zone->code,
            zoneNameEn: $zone->name_en,
            zoneNameBn: $zone->name_bn,
            baseFee: $zone->base_fee,
            etaMinDays: (int) $zone->eta_min_days,
            etaMaxDays: (int) $zone->eta_max_days,
            codAvailable: (bool) $zone->cod_available,
        );
    }

    /** @return array{0: Upazila, 1: DeliveryZone} */
    private function resolve(int $upazilaId, bool $withNames): array
    {
        $upazila = Upazila::with($withNames
            ? ['deliveryZone', 'district.deliveryZone', 'district.division']
            : ['deliveryZone', 'district.deliveryZone'])
            ->where('is_active', true)
            ->find($upazilaId);

        $zone = $upazila?->deliveryZone ?? $upazila?->district->deliveryZone;

        if ($zone === null || ! $zone->is_active) {
            throw new ApiException('LOCATION_NOT_SERVICEABLE', __('We do not deliver to this area yet'), 422);
        }

        return [$upazila, $zone];
    }
}
