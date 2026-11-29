<?php

use App\Modules\Settings\Http\Controllers\PublicSettingController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1  (public and customer routes; add ->middleware('auth:customer') where needed)

Route::get('settings/public', [PublicSettingController::class, 'show']);
