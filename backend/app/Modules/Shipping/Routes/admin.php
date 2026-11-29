<?php

use App\Modules\Shipping\Contracts\ShipmentStatus;
use App\Modules\Shipping\Http\Controllers\Admin\ShipmentController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff; add ->middleware('can:<permission>') per route)

Route::post('orders/{id}/shipments', [ShipmentController::class, 'store'])->whereUlid('id')->middleware(['can:shipments.manage', 'idempotent']);

Route::prefix('shipments')->group(function () {
    Route::get('/', [ShipmentController::class, 'index'])->middleware('can:shipments.view');
    Route::post('bulk', [ShipmentController::class, 'bulk'])->middleware('can:shipments.manage');

    Route::get('{id}', [ShipmentController::class, 'show'])->whereUlid('id')->middleware('can:shipments.view');

    // SHP-11 manual moves, one endpoint per target status.
    foreach ([
        'pickup-requested' => ShipmentStatus::PickupRequested,
        'picked-up' => ShipmentStatus::PickedUp,
        'in-transit' => ShipmentStatus::InTransit,
        'out-for-delivery' => ShipmentStatus::OutForDelivery,
        'delivered' => ShipmentStatus::Delivered,
        'delivery-failed' => ShipmentStatus::DeliveryFailed,
        'returned' => ShipmentStatus::ReturnedToMerchant,
        'cancel' => ShipmentStatus::Cancelled,
    ] as $path => $status) {
        Route::post("{id}/{$path}", [ShipmentController::class, 'transition'])->whereUlid('id')
            ->defaults('to', $status->value)->middleware('can:shipments.manage');
    }
});
