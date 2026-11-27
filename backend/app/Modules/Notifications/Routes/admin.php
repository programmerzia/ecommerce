<?php

use App\Modules\Notifications\Http\Controllers\Admin\NotificationLogController;
use App\Modules\Notifications\Http\Controllers\Admin\NotificationTemplateController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff)

Route::get('notification-templates', [NotificationTemplateController::class, 'index'])->middleware('can:notifications.view');
Route::patch('notification-templates/{template}', [NotificationTemplateController::class, 'update']); // permission checked in the FormRequest
Route::get('notification-logs', [NotificationLogController::class, 'index']); // permission checked in the FormRequest
