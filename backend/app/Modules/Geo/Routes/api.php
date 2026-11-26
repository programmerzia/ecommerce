<?php

use App\Modules\Geo\Http\Controllers\LocationController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1  (public)

Route::prefix('locations')->group(function () {
    Route::get('divisions', [LocationController::class, 'divisions']);
    Route::get('districts', [LocationController::class, 'districts']);
    Route::get('upazilas', [LocationController::class, 'upazilas']);
});

Route::get('delivery/zones', [LocationController::class, 'zones']);
Route::post('delivery/calculate', [LocationController::class, 'calculateDelivery']);
