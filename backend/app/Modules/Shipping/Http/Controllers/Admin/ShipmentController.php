<?php

namespace App\Modules\Shipping\Http\Controllers\Admin;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Shipping\Actions\CreateShipment;
use App\Modules\Shipping\Actions\TransitionShipment;
use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Modules\Shipping\Http\Requests\CreateShipmentRequest;
use App\Modules\Shipping\Http\Requests\TransitionShipmentRequest;
use App\Modules\Shipping\Http\Resources\AdminShipmentResource;
use App\Modules\Shipping\Support\ShipmentQueries;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** SHP-11. Routes name the permission; every write is audited by the Action. */
class ShipmentController
{
    public function store(string $id, CreateShipmentRequest $request, CreateShipment $action, ShipmentQueries $shipments): JsonResponse
    {
        $shipment = $action->handle($id, $request->payload(), Actor::staff($request->user()->id));

        return ApiResponse::created(AdminShipmentResource::make($shipments->detail($shipment->public_id)), __('Shipment created'));
    }

    public function show(string $id, ShipmentQueries $shipments): JsonResponse
    {
        return ApiResponse::success(AdminShipmentResource::make($shipments->detail($id)));
    }

    /** One route per target status (`to` is a route default), so there is no free-form status field. */
    public function transition(string $id, string $to, TransitionShipmentRequest $request, TransitionShipment $action, ShipmentQueries $shipments): JsonResponse
    {
        $changed = $action->handle($id, ShipmentStatus::from($to), Actor::staff($request->user()->id), $request->input('note'));

        return ApiResponse::success(AdminShipmentResource::make($shipments->detail($id)), $changed ? __('Shipment updated') : __('Shipment already in that status'));
    }
}
