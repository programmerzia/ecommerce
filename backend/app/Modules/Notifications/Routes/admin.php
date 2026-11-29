<?php

use App\Modules\Notifications\Http\Controllers\Admin\NotificationLogController;
use App\Modules\Notifications\Http\Controllers\Admin\NotificationTemplateController;
use App\Modules\Notifications\Http\Controllers\Admin\SmsSettingController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff)

Route::get('notification-templates', [NotificationTemplateController::class, 'index'])->middleware('can:notifications.view');
Route::patch('notification-templates/{template}', [NotificationTemplateController::class, 'update']); // permission checked in the FormRequest
Route::get('notification-logs', [NotificationLogController::class, 'index']); // permission checked in the FormRequest
Route::post('notification-logs/{log}/resend', [NotificationLogController::class, 'resend']); // permission checked in the FormRequest

// NTF-02: the SMS provider, configured by the admin (permission sms.configure, checked in the FormRequest or controller).
Route::get('sms-settings', [SmsSettingController::class, 'show']);
Route::put('sms-settings', [SmsSettingController::class, 'update']);
Route::post('sms-settings/test', [SmsSettingController::class, 'test'])->middleware('throttle:10,1');
