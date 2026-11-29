<?php

use App\Modules\Notifications\Http\Controllers\Api\InboxController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1  (NTF-04 customer inbox)

Route::middleware('auth:customer')->group(function () {
    Route::get('notifications', [InboxController::class, 'index']);
    Route::post('notifications/read-all', [InboxController::class, 'readAll']);   // before {notification}
    Route::post('notifications/{notification}/read', [InboxController::class, 'read']);
});
