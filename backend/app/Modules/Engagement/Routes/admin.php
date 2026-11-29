<?php

use App\Modules\Engagement\Http\Controllers\Admin\ReviewController;
use App\Modules\Engagement\Http\Controllers\Admin\TicketController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff). Each FormRequest checks its permission.

// ENG-02: reviews.view lists, reviews.moderate changes.
Route::get('reviews', [ReviewController::class, 'index']);
Route::post('reviews/bulk', [ReviewController::class, 'bulk']);
Route::post('reviews/{id}/approve', [ReviewController::class, 'approve'])->whereUlid('id');
Route::post('reviews/{id}/reject', [ReviewController::class, 'reject'])->whereUlid('id');
Route::post('reviews/{id}/hide', [ReviewController::class, 'hide'])->whereUlid('id');
Route::post('reviews/{id}/reply', [ReviewController::class, 'reply'])->whereUlid('id');

// ENG-03: support.view reads, support.reply writes.
Route::get('support/tickets', [TicketController::class, 'index']);
Route::get('support/tickets/{id}', [TicketController::class, 'show'])->whereUlid('id')->middleware('can:support.view');
Route::post('support/tickets/{id}/reply', [TicketController::class, 'reply'])->whereUlid('id');
Route::post('support/tickets/{id}/note', [TicketController::class, 'note'])->whereUlid('id');
Route::patch('support/tickets/{id}', [TicketController::class, 'update'])->whereUlid('id');
