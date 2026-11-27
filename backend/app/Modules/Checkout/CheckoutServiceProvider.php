<?php

namespace App\Modules\Checkout;

use App\Platform\Modules\ModuleServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

/** Checkout owns no tables: it orchestrates Cart, Promotions, Geo, Inventory, Orders and Payments (ADR-014). */
class CheckoutServiceProvider extends ModuleServiceProvider
{
    public function boot(): void
    {
        parent::boot();

        // Place-order: per customer, else per guest token (hashed), else per IP. Replays count too.
        RateLimiter::for('checkout-place-order', function (Request $request) {
            $customer = $request->bearerToken() !== null ? $request->user('customer') : null;
            $token = $request->header('X-Guest-Token');
            $key = $customer ? 'c:'.$customer->getAuthIdentifier()
                : (is_string($token) && $token !== '' ? 'g:'.hash('sha256', $token) : 'ip:'.$request->ip());

            return Limit::perMinute((int) config('payments.place_order_limit_per_minute', 20))->by($key);
        });
    }
}
