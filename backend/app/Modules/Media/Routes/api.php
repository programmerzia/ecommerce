<?php

use App\Modules\Media\Http\Controllers\UploadController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1  (public and customer routes)

Route::post('uploads', [UploadController::class, 'store'])->middleware(['auth:customer', 'throttle:10,1']);
