<?php

namespace App\Modules\Cart;

use App\Modules\Cart\Console\PruneGuestCarts;
use App\Modules\Cart\Contracts\CartReader;
use App\Modules\Cart\Support\CartOwner;
use App\Modules\Cart\Support\EloquentCartReader;
use App\Platform\Modules\ModuleServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

class CartServiceProvider extends ModuleServiceProvider
{
    public function register(): void
    {
        $this->app->bind(CartReader::class, EloquentCartReader::class);
    }

    public function boot(): void
    {
        parent::boot();

        $this->commands([PruneGuestCarts::class]);

        // Cart writes: per customer, else per guest token (hashed), else per IP. A malformed token falls back to the IP.
        RateLimiter::for('cart-write', function (Request $request) {
            $customer = $request->bearerToken() !== null ? $request->user('customer') : null;
            $token = $request->header('X-Guest-Token');
            $key = $customer ? 'c:'.$customer->getAuthIdentifier()
                : (is_string($token) && preg_match(CartOwner::TOKEN_PATTERN, $token) ? 'g:'.hash('sha256', $token) : 'ip:'.$request->ip());

            return Limit::perMinute((int) config('cart.write_limit_per_minute'))->by($key);
        });
    }
}
