<?php

use App\Modules\Inventory\Http\Controllers\Admin\InventoryController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff; add ->middleware('can:<permission>') per route)

Route::get('stock-movements', [InventoryController::class, 'allMovements'])->middleware('can:inventory.view');

Route::prefix('inventory')->whereNumber('variantId')->group(function () {
    Route::get('/', [InventoryController::class, 'index'])->middleware('can:inventory.view');
    Route::post('bulk-adjust', [InventoryController::class, 'bulkAdjust'])->middleware(['can:inventory.adjust', 'idempotent']);
    Route::post('import', [InventoryController::class, 'import'])->middleware(['can:inventory.adjust', 'idempotent']);
    Route::get('{variantId}/movements', [InventoryController::class, 'movements'])->middleware('can:inventory.view');
    Route::post('{variantId}/restock', [InventoryController::class, 'restock'])->middleware(['can:inventory.adjust', 'idempotent']);
    Route::post('{variantId}/adjust', [InventoryController::class, 'adjust'])->middleware(['can:inventory.adjust', 'idempotent']);
    Route::patch('{variantId}', [InventoryController::class, 'updateThreshold'])->middleware('can:inventory.adjust');
});
