<?php

use App\Modules\Media\Http\Controllers\UploadController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff). Permission `media.upload` is checked in the FormRequest.

Route::post('uploads', [UploadController::class, 'store'])->middleware('throttle:60,1');
