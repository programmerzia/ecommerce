<?php

use App\Modules\Orders\Http\Controllers\OrderController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1  (public and customer routes; add ->middleware('auth:customer') where needed)

// Guests: the order number and the phone it was placed with are the proof (ORD-04, ORD-05). Throttled per IP.
Route::post('orders/track', [OrderController::class, 'track'])->middleware('throttle:order-lookup');
Route::post('orders/cancel', [OrderController::class, 'guestCancel'])->middleware(['throttle:order-lookup', 'idempotent']);

Route::middleware('auth:customer')->prefix('orders')->group(function () {
    Route::get('/', [OrderController::class, 'index']);
    Route::get('{id}', [OrderController::class, 'show'])->whereUlid('id');
    Route::post('{id}/cancel', [OrderController::class, 'cancel'])->whereUlid('id')->middleware('idempotent');
});
