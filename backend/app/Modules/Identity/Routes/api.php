<?php

use App\Modules\Identity\Http\Controllers\Admin\StaffAuthController;
use App\Modules\Identity\Http\Controllers\CustomerAuthController;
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
    });
});

// Staff login is the one admin endpoint that cannot sit behind auth:staff, so it is declared here.
Route::post('admin/auth/login', [StaffAuthController::class, 'login'])->middleware('throttle:20,1');
