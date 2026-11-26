<?php

use App\Modules\Geo\Http\Controllers\Admin\DeliveryZoneController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff)

Route::get('delivery-zones', [DeliveryZoneController::class, 'index'])->middleware('can:delivery-zones.view');
Route::patch('delivery-zones/{zone}', [DeliveryZoneController::class, 'update']); // permission checked in the FormRequest
