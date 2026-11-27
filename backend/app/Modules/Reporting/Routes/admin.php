<?php

use App\Modules\Reporting\Http\Controllers\Admin\DashboardController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff)

Route::get('dashboard', [DashboardController::class, 'show'])->middleware('can:reports.view');   // RPT-01
