<?php

use App\Modules\Identity\Http\Controllers\Admin\AuditLogController;
use App\Modules\Identity\Http\Controllers\Admin\StaffAuthController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff)

Route::get('auth/me', [StaffAuthController::class, 'me']);
Route::post('auth/logout', [StaffAuthController::class, 'logout']);

Route::get('audit-logs', [AuditLogController::class, 'index'])->middleware('can:audit-logs.view');
