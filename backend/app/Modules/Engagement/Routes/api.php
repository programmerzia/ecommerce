<?php

use App\Modules\Engagement\Http\Controllers\ReviewController;
use App\Modules\Engagement\Http\Controllers\TicketController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1

// ENG-01: public reviews of a product.
Route::get('products/{slug}/reviews', [ReviewController::class, 'forProduct']);

Route::middleware('auth:customer')->group(function () {
    Route::get('reviews', [ReviewController::class, 'mine']);
    Route::get('reviews/eligible', [ReviewController::class, 'eligible']);
    Route::post('order-items/{id}/review', [ReviewController::class, 'store'])->whereNumber('id');
    Route::put('reviews/{id}', [ReviewController::class, 'update'])->whereUlid('id');
    Route::delete('reviews/{id}', [ReviewController::class, 'destroy'])->whereUlid('id');
});

// ENG-03: support tickets, also the contact form. Creating and looking up work for guests, throttled.
Route::prefix('support/tickets')->group(function () {
    Route::post('/', [TicketController::class, 'store'])->middleware('throttle:support-create');
    Route::get('lookup', [TicketController::class, 'lookup'])->middleware('throttle:support-lookup');

    Route::middleware('auth:customer')->group(function () {
        Route::get('/', [TicketController::class, 'index']);
        Route::get('{id}', [TicketController::class, 'show'])->whereUlid('id');
        Route::post('{id}/messages', [TicketController::class, 'message'])->whereUlid('id')->middleware('throttle:support-create');
        Route::post('{id}/close', [TicketController::class, 'close'])->whereUlid('id');
    });
});
