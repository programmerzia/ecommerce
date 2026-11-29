<?php

use App\Modules\Orders\Http\Controllers\Admin\BlockedPhoneController;
use App\Modules\Orders\Http\Controllers\Admin\OrderController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff; add ->middleware('can:<permission>') per route)

Route::prefix('orders')->group(function () {
    Route::get('/', [OrderController::class, 'index'])->middleware('can:orders.view');
    Route::post('bulk', [OrderController::class, 'bulk']);   // confirm|process: orders.manage, cancel: orders.cancel (FormRequest)
    Route::get('{id}', [OrderController::class, 'show'])->whereUlid('id')->middleware('can:orders.view');
    Route::post('{id}/confirm', [OrderController::class, 'confirm'])->whereUlid('id')->middleware('can:orders.manage');
    Route::post('{id}/process', [OrderController::class, 'process'])->whereUlid('id')->middleware('can:orders.manage');
    Route::post('{id}/cancel', [OrderController::class, 'cancel'])->whereUlid('id')->middleware('can:orders.cancel');
    Route::post('{id}/risk/clear', [OrderController::class, 'clearReview'])->whereUlid('id')->middleware('can:orders.manage');
    Route::post('{id}/notes', [OrderController::class, 'addNote'])->whereUlid('id')->middleware('can:orders.manage');
});

// ORD-07 (reduced scope): the COD phone blocklist. List checks orders.view and writes orders.manage in the FormRequests.
Route::get('blocked-phones', [BlockedPhoneController::class, 'index']);
Route::post('blocked-phones', [BlockedPhoneController::class, 'store']);
Route::patch('blocked-phones/{blocked_phone}', [BlockedPhoneController::class, 'update'])->whereNumber('blocked_phone');
Route::delete('blocked-phones/{blocked_phone}', [BlockedPhoneController::class, 'destroy'])->whereNumber('blocked_phone')->middleware('can:orders.manage');
