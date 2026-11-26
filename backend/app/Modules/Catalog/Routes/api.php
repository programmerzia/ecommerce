<?php

use App\Modules\Catalog\Http\Controllers\BrandController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1  (public and customer routes; add ->middleware('auth:customer') where needed)

// Brand
Route::get('brands', [BrandController::class, 'index']);
Route::get('brands/{slug}', [BrandController::class, 'show']);
