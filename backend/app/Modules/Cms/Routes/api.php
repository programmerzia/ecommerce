<?php

use App\Modules\Cms\Http\Controllers\HomeController;
use App\Modules\Cms\Http\Controllers\PageController;
use App\Modules\Cms\Http\Controllers\SitemapController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1  (public)

Route::get('home', [HomeController::class, 'show']);                // CMS-01
Route::get('pages', [PageController::class, 'index']);              // CMS-02: published pages, titles only
Route::get('pages/{slug}', [PageController::class, 'show']);        // CMS-02
Route::get('sitemap', [SitemapController::class, 'show']);          // CMS-03 (reduced): slugs + updated_at for the crawler
