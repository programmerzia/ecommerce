<?php

use App\Modules\Catalog\Http\Controllers\Admin\BrandController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff; add ->middleware('can:<permission>') per route)

// Brand  (write permissions are checked in the FormRequests and, for delete, here)
Route::get('brands', [BrandController::class, 'index'])->middleware('can:catalog.view');
Route::post('brands', [BrandController::class, 'store']);
Route::get('brands/{brand}', [BrandController::class, 'show'])->middleware('can:catalog.view');
Route::patch('brands/{brand}', [BrandController::class, 'update']);
Route::delete('brands/{brand}', [BrandController::class, 'destroy'])->middleware('can:catalog.manage');
