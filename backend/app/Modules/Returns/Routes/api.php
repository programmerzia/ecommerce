<?php

use App\Modules\Returns\Http\Controllers\ReturnController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1  (public and customer routes)

Route::get('returns/reasons', [ReturnController::class, 'reasons']);

// A guest proves the order like tracking does (order number + phone). Throttled per IP like the other guest lookups.
Route::post('orders/returns', [ReturnController::class, 'guestStore'])->middleware(['throttle:order-lookup', 'idempotent']);

Route::middleware('auth:customer')->group(function () {
    Route::post('orders/{id}/returns', [ReturnController::class, 'store'])->whereUlid('id')->middleware('idempotent');
    Route::get('returns', [ReturnController::class, 'index']);
    Route::get('returns/{id}', [ReturnController::class, 'show'])->whereUlid('id');
});
