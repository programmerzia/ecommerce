<?php

use App\Modules\Cart\Http\Controllers\CartController;
use App\Modules\Cart\Http\Controllers\WishlistController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1
// Cart routes are open to guests (X-Guest-Token) and customers (Bearer token); CartOwner decides whose cart it is.

Route::get('cart', [CartController::class, 'show']);

Route::middleware('throttle:cart-write')->group(function () {
    Route::post('cart/items', [CartController::class, 'addItem']);
    Route::put('cart/items/{item}', [CartController::class, 'updateItem'])->whereNumber('item');
    Route::delete('cart/items/{item}', [CartController::class, 'removeItem'])->whereNumber('item');
    Route::delete('cart', [CartController::class, 'clear']);
    Route::post('cart/coupon', [CartController::class, 'applyCoupon']);
    Route::delete('cart/coupon', [CartController::class, 'removeCoupon']);
    Route::post('cart/merge', [CartController::class, 'merge'])->middleware('auth:customer');
});

Route::middleware('auth:customer')->prefix('wishlist')->group(function () {
    Route::get('/', [WishlistController::class, 'index']);
    Route::post('items', [WishlistController::class, 'store']);
    Route::delete('items/{productId}', [WishlistController::class, 'destroy'])->whereNumber('productId');
});
