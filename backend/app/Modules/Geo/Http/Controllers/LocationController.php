<?php

namespace App\Modules\Geo\Http\Controllers;

use App\Modules\Geo\Contracts\DeliveryZoneResolver;
use App\Modules\Geo\Http\Resources\DeliveryZoneResource;
use App\Modules\Geo\Http\Resources\LocationResource;
use App\Modules\Geo\Models\DeliveryZone;
use App\Modules\Geo\Models\District;
use App\Modules\Geo\Models\Division;
use App\Modules\Geo\Models\Upazila;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/**
 * Public, cacheable reference data behind the Division -> District -> Upazila
 * cascade on every address form.
 */
class LocationController
{
    private const CACHE_SECONDS = 86400;

    public function divisions(): JsonResponse
    {
        $rows = Cache::remember('geo:divisions', self::CACHE_SECONDS, fn () => LocationResource::collection(
            Division::orderBy('name_en')->get()
        )->resolve());

        return ApiResponse::success($rows);
    }

    public function districts(Request $request): JsonResponse
    {
        $data = $request->validate(['division_id' => ['required', 'integer']]);

        $rows = Cache::remember("geo:districts:{$data['division_id']}", self::CACHE_SECONDS, fn () => LocationResource::collection(
            District::where('division_id', $data['division_id'])->orderBy('name_en')->get()
        )->resolve());

        return ApiResponse::success($rows);
    }

    public function upazilas(Request $request): JsonResponse
    {
        $data = $request->validate(['district_id' => ['required', 'integer']]);

        $rows = Cache::remember("geo:upazilas:{$data['district_id']}", self::CACHE_SECONDS, fn () => LocationResource::collection(
            Upazila::where('district_id', $data['district_id'])->where('is_active', true)->orderBy('name_en')->get()
        )->resolve());

        return ApiResponse::success($rows);
    }

    /**
     * Zone-level delivery charge for an address. The Shipping module will
     * extend this with weight tiers and free-delivery rules (task SHP-03);
     * the response shape must stay backward compatible.
     */
    public function calculateDelivery(Request $request, DeliveryZoneResolver $zones): JsonResponse
    {
        $data = $request->validate(['upazila_id' => ['required', 'integer']]);

        $zone = $zones->forUpazila($data['upazila_id']);

        return ApiResponse::success([
            'zone' => ['code' => $zone->code, 'name_en' => $zone->name_en, 'name_bn' => $zone->name_bn],
            'delivery_charge' => $zone->base_fee,
            'eta_days' => ['min' => $zone->eta_min_days, 'max' => $zone->eta_max_days],
            'cod_available' => $zone->cod_available,
        ]);
    }

    public function zones(): JsonResponse
    {
        return ApiResponse::success(DeliveryZoneResource::collection(
            DeliveryZone::where('is_active', true)->orderBy('id')->get()
        ));
    }
}
