<?php

use App\Modules\Payments\Http\Controllers\Admin\RefundController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff; add ->middleware('can:<permission>') per route)

// PAY-08: refunds. Manual for COD (the money is sent outside the system and recorded here), gateway-ready for online payments.
Route::post('payments/{id}/refunds', [RefundController::class, 'store'])->whereUlid('id')->middleware(['can:payments.refund', 'idempotent']);
Route::get('refunds', [RefundController::class, 'index'])->middleware('can:payments.view');
