<?php

use App\Modules\Checkout\Http\Controllers\CheckoutController;
use Illuminate\Support\Facades\Route;

// Prefix: /api/v1
// Open to guests (X-Guest-Token) and customers (Bearer); the cart owner comes from the token, never the body.

Route::get('payment/methods', [CheckoutController::class, 'paymentMethods']);
Route::post('checkout/calculate', [CheckoutController::class, 'calculate']);
Route::post('checkout/place-order', [CheckoutController::class, 'placeOrder'])
    ->middleware(['throttle:checkout-place-order', 'idempotent']);
