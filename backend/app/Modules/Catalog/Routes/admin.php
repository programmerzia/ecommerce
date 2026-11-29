<?php

use App\Modules\Catalog\Http\Controllers\Admin\AttributeController;
use App\Modules\Catalog\Http\Controllers\Admin\AttributeValueController;
use App\Modules\Catalog\Http\Controllers\Admin\BrandController;
use App\Modules\Catalog\Http\Controllers\Admin\CategoryController;
use App\Modules\Catalog\Http\Controllers\Admin\ProductController;
use App\Modules\Catalog\Http\Controllers\Admin\ProductImageController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff; add ->middleware('can:<permission>') per route)

// Brand  (write permissions are checked in the FormRequests and, for delete, here)
Route::get('brands', [BrandController::class, 'index'])->middleware('can:catalog.view');
Route::post('brands', [BrandController::class, 'store']);
Route::get('brands/{brand}', [BrandController::class, 'show'])->middleware('can:catalog.view');
Route::patch('brands/{brand}', [BrandController::class, 'update']);
Route::delete('brands/{brand}', [BrandController::class, 'destroy'])->middleware('can:catalog.manage');

// Category  (write permissions are checked in the FormRequests and, for delete, here)
Route::get('categories', [CategoryController::class, 'index'])->middleware('can:catalog.view');
Route::post('categories', [CategoryController::class, 'store']);
Route::put('categories/reorder', [CategoryController::class, 'reorder']);
Route::get('categories/{category}', [CategoryController::class, 'show'])->middleware('can:catalog.view');
Route::patch('categories/{category}', [CategoryController::class, 'update']);
Route::delete('categories/{category}', [CategoryController::class, 'destroy'])->middleware('can:catalog.manage');

// Product  (nested variants are created, changed and removed through the product's own POST/PATCH)
Route::get('products', [ProductController::class, 'index']);   // catalog.view is checked in the FormRequest
Route::get('products/export', [ProductController::class, 'export']);   // catalog.view (FormRequest)
Route::post('products/import', [ProductController::class, 'import']);   // catalog.manage (FormRequest)
Route::post('products/bulk', [ProductController::class, 'bulk']);   // catalog.manage (FormRequest)
Route::post('products', [ProductController::class, 'store']);
Route::post('products/{product}/duplicate', [ProductController::class, 'duplicate'])->middleware('can:catalog.manage');
Route::get('products/{product}', [ProductController::class, 'show'])->middleware('can:catalog.view');
Route::patch('products/{product}', [ProductController::class, 'update']);
Route::delete('products/{product}', [ProductController::class, 'destroy'])->middleware('can:catalog.manage');

// Product images  ({image} must belong to {product}: scoped binding)
Route::scopeBindings()->group(function () {
    Route::post('products/{product}/images', [ProductImageController::class, 'store']);
    Route::put('products/{product}/images/reorder', [ProductImageController::class, 'reorder']);
    Route::patch('products/{product}/images/{image}', [ProductImageController::class, 'update']);
    Route::delete('products/{product}/images/{image}', [ProductImageController::class, 'destroy'])->middleware('can:catalog.manage');
});

// Attributes and their values
Route::get('attributes', [AttributeController::class, 'index'])->middleware('can:catalog.view');
Route::post('attributes', [AttributeController::class, 'store']);
Route::get('attributes/{attribute}', [AttributeController::class, 'show'])->middleware('can:catalog.view');
Route::patch('attributes/{attribute}', [AttributeController::class, 'update']);
Route::delete('attributes/{attribute}', [AttributeController::class, 'destroy'])->middleware('can:catalog.manage');

Route::scopeBindings()->group(function () {
    Route::post('attributes/{attribute}/values', [AttributeValueController::class, 'store']);
    Route::patch('attributes/{attribute}/values/{value}', [AttributeValueController::class, 'update']);
    Route::delete('attributes/{attribute}/values/{value}', [AttributeValueController::class, 'destroy'])->middleware('can:catalog.manage');
});
