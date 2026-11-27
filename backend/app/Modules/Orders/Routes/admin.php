<?php

use App\Modules\Orders\Http\Controllers\Admin\OrderController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff; add ->middleware('can:<permission>') per route)

Route::prefix('orders')->group(function () {
    Route::get('/', [OrderController::class, 'index'])->middleware('can:orders.view');
    Route::get('{id}', [OrderController::class, 'show'])->whereUlid('id')->middleware('can:orders.view');
    Route::post('{id}/confirm', [OrderController::class, 'confirm'])->whereUlid('id')->middleware('can:orders.manage');
    Route::post('{id}/process', [OrderController::class, 'process'])->whereUlid('id')->middleware('can:orders.manage');
    Route::post('{id}/cancel', [OrderController::class, 'cancel'])->whereUlid('id')->middleware('can:orders.cancel');
    Route::post('{id}/notes', [OrderController::class, 'addNote'])->whereUlid('id')->middleware('can:orders.manage');
});
