<?php

use App\Modules\Identity\Http\Controllers\AddressController;
use App\Modules\Identity\Http\Controllers\Admin\StaffAuthController;
use App\Modules\Identity\Http\Controllers\CustomerAuthController;
use App\Modules\Identity\Http\Controllers\SessionController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1

Route::prefix('auth')->group(function () {
    // The OTP actions enforce their own per-phone and per-IP limits; this is a coarse outer guard.
    Route::middleware('throttle:20,1')->group(function () {
        Route::post('send-otp', [CustomerAuthController::class, 'sendOtp']);
        Route::post('verify-otp', [CustomerAuthController::class, 'verifyOtp']);
    });

    Route::middleware('auth:customer')->group(function () {
        Route::get('profile', [CustomerAuthController::class, 'profile']);
        Route::put('profile', [CustomerAuthController::class, 'updateProfile']);
        Route::post('logout', [CustomerAuthController::class, 'logout']);
        Route::get('sessions', [SessionController::class, 'index']);                       // FND-07
        Route::post('sessions/revoke-others', [SessionController::class, 'revokeOthers']);
        Route::delete('sessions/{id}', [SessionController::class, 'destroy'])->whereNumber('id');
    });
});

// FND-04: saved addresses.
Route::middleware('auth:customer')->prefix('addresses')->group(function () {
    Route::get('/', [AddressController::class, 'index']);
    Route::post('/', [AddressController::class, 'store']);
    Route::put('{id}', [AddressController::class, 'update'])->whereUlid('id');
    Route::delete('{id}', [AddressController::class, 'destroy'])->whereUlid('id');
    Route::post('{id}/default', [AddressController::class, 'makeDefault'])->whereUlid('id');
});

// Staff login is the one admin endpoint that cannot sit behind auth:staff, so it is declared here.
Route::post('admin/auth/login', [StaffAuthController::class, 'login'])->middleware('throttle:20,1');
