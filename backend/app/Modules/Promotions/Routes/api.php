<?php

use App\Modules\Promotions\Http\Controllers\CouponController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1  (public and customer routes)

Route::get('coupons', [CouponController::class, 'index']);   // public offers: is_public and usable now
