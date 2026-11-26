<?php

use App\Modules\Catalog\Http\Controllers\BrandController;
use App\Modules\Catalog\Http\Controllers\CategoryController;
use App\Modules\Catalog\Http\Controllers\ProductController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1  (public and customer routes; add ->middleware('auth:customer') where needed)

// Brand
Route::get('brands', [BrandController::class, 'index']);
Route::get('brands/{slug}', [BrandController::class, 'show']);

// Category
Route::get('categories', [CategoryController::class, 'index']);
Route::get('categories/{slug}', [CategoryController::class, 'show']);

// Product (CAT-05, CAT-06, CAT-07)
Route::get('products', [ProductController::class, 'index']);
Route::get('products/search/suggest', [ProductController::class, 'suggest'])->middleware('throttle:60,1');   // before {slug}
Route::get('products/{slug}', [ProductController::class, 'show']);
