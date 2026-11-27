<?php

use App\Modules\Promotions\Http\Controllers\Admin\CouponController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1/admin  (already behind auth:staff). PRM-01. The list and writes check their permission in the
// FormRequest; the others here.

Route::get('coupons', [CouponController::class, 'index']);
Route::post('coupons', [CouponController::class, 'store']);
Route::get('coupons/{coupon}', [CouponController::class, 'show'])->whereNumber('coupon')->middleware('can:coupons.view');
Route::patch('coupons/{coupon}', [CouponController::class, 'update'])->whereNumber('coupon');
Route::post('coupons/{coupon}/activate', [CouponController::class, 'activate'])->whereNumber('coupon')->middleware('can:coupons.manage');
Route::post('coupons/{coupon}/deactivate', [CouponController::class, 'deactivate'])->whereNumber('coupon')->middleware('can:coupons.manage');
Route::delete('coupons/{coupon}', [CouponController::class, 'destroy'])->whereNumber('coupon')->middleware('can:coupons.manage');
