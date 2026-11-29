<?php

use App\Modules\Identity\Http\Controllers\Admin\AuditLogController;
use App\Modules\Identity\Http\Controllers\Admin\CustomerController;
use App\Modules\Identity\Http\Controllers\Admin\RoleController;
use App\Modules\Identity\Http\Controllers\Admin\StaffAuthController;
use App\Modules\Identity\Http\Controllers\Admin\StaffController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff)

Route::get('auth/me', [StaffAuthController::class, 'me']);
Route::post('auth/logout', [StaffAuthController::class, 'logout']);

Route::get('audit-logs', [AuditLogController::class, 'index'])->middleware('can:audit-logs.view');

// FND-05 staff management. List, create, update and the role change check their permission in the FormRequest.
Route::get('roles', [RoleController::class, 'index'])->middleware('can:staff.view');
Route::get('permissions', [RoleController::class, 'permissions'])->middleware('can:staff.view');
Route::post('roles', [RoleController::class, 'store']);   // roles.manage is checked in the FormRequest
Route::put('roles/{role}', [RoleController::class, 'update'])->whereNumber('role');
Route::delete('roles/{role}', [RoleController::class, 'destroy'])->whereNumber('role')->middleware('can:roles.manage');
Route::get('staff', [StaffController::class, 'index']);
Route::post('staff', [StaffController::class, 'store']);
Route::get('staff/{staff}', [StaffController::class, 'show'])->whereNumber('staff')->middleware('can:staff.view');
Route::patch('staff/{staff}', [StaffController::class, 'update'])->whereNumber('staff');
Route::put('staff/{staff}/roles', [StaffController::class, 'syncRoles'])->whereNumber('staff');
Route::post('staff/{staff}/activate', [StaffController::class, 'activate'])->whereNumber('staff')->middleware('can:staff.manage');
Route::post('staff/{staff}/deactivate', [StaffController::class, 'deactivate'])->whereNumber('staff')->middleware('can:staff.manage');

// FND-12 customers, by public id.
Route::get('customers', [CustomerController::class, 'index']);
Route::get('customers/{customer:public_id}', [CustomerController::class, 'show'])->whereUlid('customer')->middleware('can:customers.view');
Route::get('customers/{customer:public_id}/orders', [CustomerController::class, 'orders'])->whereUlid('customer')->middleware('can:customers.view');
Route::get('customers/{customer:public_id}/addresses', [CustomerController::class, 'addresses'])->whereUlid('customer')->middleware('can:customers.view');
Route::post('customers/{customer:public_id}/block', [CustomerController::class, 'block'])->whereUlid('customer');
Route::post('customers/{customer:public_id}/unblock', [CustomerController::class, 'unblock'])->whereUlid('customer');
