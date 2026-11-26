<?php

namespace App\Modules\Geo\Http\Controllers\Admin;

use App\Modules\Geo\Actions\UpdateDeliveryZone;
use App\Modules\Geo\Http\Requests\UpdateDeliveryZoneRequest;
use App\Modules\Geo\Http\Resources\DeliveryZoneResource;
use App\Modules\Geo\Models\DeliveryZone;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

class DeliveryZoneController
{
    public function index(): JsonResponse
    {
        return ApiResponse::success(DeliveryZoneResource::collection(DeliveryZone::orderBy('id')->get()));
    }

    public function update(UpdateDeliveryZoneRequest $request, DeliveryZone $zone, UpdateDeliveryZone $action): JsonResponse
    {
        $zone = $action->handle($zone, $request->validated());

        return ApiResponse::success(DeliveryZoneResource::make($zone), __('Delivery zone updated'));
    }
}
