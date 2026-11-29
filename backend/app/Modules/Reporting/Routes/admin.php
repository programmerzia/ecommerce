<?php

use App\Modules\Reporting\Http\Controllers\Admin\DashboardController;
use App\Modules\Reporting\Http\Controllers\Admin\ExportController;
use App\Modules\Reporting\Http\Controllers\Admin\ReportController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff)

Route::get('dashboard', [DashboardController::class, 'show'])->middleware('can:reports.view');   // RPT-01, RPT-02

Route::middleware('can:reports.view')->prefix('reports')->group(function () {   // RPT-02, RPT-03
    Route::get('sales', [ReportController::class, 'sales']);
    Route::get('products', [ReportController::class, 'products']);
    Route::get('categories', [ReportController::class, 'categories']);
    Route::get('brands', [ReportController::class, 'brands']);
    Route::get('customers', [ReportController::class, 'customers']);
    Route::get('orders', [ReportController::class, 'orders']);
    Route::get('inventory', [ReportController::class, 'inventory']);
    Route::get('cod', [ReportController::class, 'cod']);
    Route::get('coupons', [ReportController::class, 'coupons']);
});

Route::get('exports/{type}', [ExportController::class, 'show'])->middleware('can:reports.export');   // RPT-04
