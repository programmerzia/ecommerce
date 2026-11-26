<?php

use App\Modules\Settings\Http\Controllers\Admin\SettingController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff)

Route::get('settings', [SettingController::class, 'index'])->middleware('can:settings.view');
Route::put('settings', [SettingController::class, 'update']); // permission checked in the FormRequest
