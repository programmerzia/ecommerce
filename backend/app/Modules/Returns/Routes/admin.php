<?php

use App\Modules\Returns\Http\Controllers\Admin\ReturnController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff)

Route::prefix('returns')->group(function () {
    Route::get('/', [ReturnController::class, 'index'])->middleware('can:returns.view');
    Route::get('{id}', [ReturnController::class, 'show'])->whereUlid('id')->middleware('can:returns.view');
    Route::post('{id}/approve', [ReturnController::class, 'approve'])->whereUlid('id')->middleware('can:returns.manage');
    Route::post('{id}/reject', [ReturnController::class, 'reject'])->whereUlid('id')->middleware('can:returns.manage');
    Route::post('{id}/cancel', [ReturnController::class, 'cancel'])->whereUlid('id')->middleware('can:returns.manage');
    // Stock and money: idempotent.
    Route::post('{id}/receive', [ReturnController::class, 'receive'])->whereUlid('id')->middleware(['can:returns.manage', 'idempotent']);
    Route::post('{id}/refund', [ReturnController::class, 'refund'])->whereUlid('id')->middleware(['can:payments.refund', 'idempotent']);
});
