<?php

use App\Modules\Cms\Http\Controllers\Admin\BannerController;
use App\Modules\Cms\Http\Controllers\Admin\HomeSectionController;
use App\Modules\Cms\Http\Controllers\Admin\PageController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff). Everything needs `cms.manage`: the FormRequests check it on list and writes, `can:` on show and delete.

Route::get('banners', [BannerController::class, 'index']);
Route::post('banners', [BannerController::class, 'store']);
Route::get('banners/{banner}', [BannerController::class, 'show'])->whereNumber('banner')->middleware('can:cms.manage');
Route::patch('banners/{banner}', [BannerController::class, 'update'])->whereNumber('banner');
Route::delete('banners/{banner}', [BannerController::class, 'destroy'])->whereNumber('banner')->middleware('can:cms.manage');

Route::get('home-sections', [HomeSectionController::class, 'index']);
Route::post('home-sections', [HomeSectionController::class, 'store']);
Route::get('home-sections/{home_section}', [HomeSectionController::class, 'show'])->whereNumber('home_section')->middleware('can:cms.manage');
Route::patch('home-sections/{home_section}', [HomeSectionController::class, 'update'])->whereNumber('home_section');
Route::delete('home-sections/{home_section}', [HomeSectionController::class, 'destroy'])->whereNumber('home_section')->middleware('can:cms.manage');

Route::get('pages', [PageController::class, 'index']);
Route::post('pages', [PageController::class, 'store']);
Route::get('pages/{page}', [PageController::class, 'show'])->whereNumber('page')->middleware('can:cms.manage');
Route::patch('pages/{page}', [PageController::class, 'update'])->whereNumber('page');
Route::delete('pages/{page}', [PageController::class, 'destroy'])->whereNumber('page')->middleware('can:cms.manage');
